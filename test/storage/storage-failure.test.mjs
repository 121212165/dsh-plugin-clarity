import test from 'node:test';
import assert from 'node:assert/strict';
import { createStoragePort, clearPersisted, loadState, saveState } from '../../src/storage.mjs';
import { emptyState } from '../../src/domain.mjs';

const KEY='dsh-plugin-clarity.v2',LEGACY='dsh-plugin-clarity.v1';
const NOW='2025-01-01T00:00:00.000Z';

function fixture(initial={},hooks={}){
  const store=new Map(Object.entries(initial)),writes=[],removals=[];
  const storage={
    getItem(key){return hooks.read?hooks.read(key,store):store.get(key)??null;},
    setItem(key,value){writes.push([key,value]);store.set(key,value);hooks.write?.(key,value,store);},
    removeItem(key){removals.push(key);if(hooks.remove)hooks.remove(key,store);else store.delete(key);},
  };
  return {store,writes,removals,port:createStoragePort(storage)};
}

test('quota and security errors remain explicit and unconfirmed deletion is partial clear',()=>{
  const port=createStoragePort({getItem(){return null;},setItem(){throw new DOMException('quota','QuotaExceededError');},removeItem(){throw new DOMException('denied','SecurityError');}});
  const unreadable=createStoragePort({getItem(){throw new DOMException('denied','SecurityError');}});
  assert.equal(unreadable.read().error.code,'READ_FAILED');
  assert.equal(clearPersisted(unreadable).error.code,'READ_FAILED');
  assert.equal(port.write('x').error.code,'WRITE_FAILED');
  assert.equal(clearPersisted(port).error.code,'PARTIAL_CLEAR');
});

test('load records both raw keys and successful save refreshes the observed snapshot',()=>{
  const original=JSON.stringify(emptyState(NOW));
  const f=fixture({[KEY]:original});
  const loaded=loadState(f.port);
  assert.equal(loaded.ok,true);
  assert.deepEqual(f.port.snapshot,{current:original,legacy:null});
  const changed={...loaded.value,revision:1};
  assert.equal(saveState(f.port,changed).ok,true);
  assert.equal(f.port.snapshot.current,f.store.get(KEY));
  assert.equal(f.port.snapshot.legacy,null);
  assert.equal(saveState(f.port,{...changed,revision:2}).ok,true,'this writer can save again after its snapshot updates');
});

test('stale current or legacy snapshot returns conflict before any write',()=>{
  for(const changedKey of [KEY,LEGACY]){
    const original=JSON.stringify(emptyState(NOW));
    const f=fixture({[KEY]:original,[LEGACY]:'legacy-original'});
    const loaded=loadState(f.port);
    assert.equal(loaded.ok,true);
    const external='concurrent-writer-bytes';
    f.store.set(changedKey,external);
    const before=new Map(f.store);
    const result=saveState(f.port,{...loaded.value,revision:1});
    assert.equal(result.ok,false);
    assert.equal(result.error.code,'CONFLICT');
    assert.equal(result.error.details.state,'unchanged');
    assert.deepEqual(f.store,before,'stale save leaves both keys byte-for-byte unchanged');
    assert.equal(f.store.get(changedKey),external);
    assert.deepEqual(f.writes,[],'conflict detection must happen before writing');
    assert.deepEqual(f.removals,[],'conflict must not remove either key');
  }
});

test('read-back mismatch reports STATE_UNKNOWN and never rolls back over another writer',()=>{
  const original=JSON.stringify(emptyState(NOW));
  const external='newer-writer-bytes';
  const f=fixture({[KEY]:original},{write(key,_value,store){if(key===KEY)store.set(key,external);}});
  const loaded=loadState(f.port);
  assert.equal(loaded.ok,true);
  const result=saveState(f.port,{...loaded.value,revision:1});
  assert.equal(result.ok,false);
  assert.equal(result.error.code,'STATE_UNKNOWN');
  assert.equal(result.error.details.state,'unknown');
  assert.equal(f.store.get(KEY),external);
  assert.equal(f.writes.length,1,'failed verification must not restore the earlier snapshot');
  assert.deepEqual(f.removals,[]);
});

test('read-back failure reports STATE_UNKNOWN without attempting rollback',()=>{
  let wrote=false;
  const f=fixture({[KEY]:JSON.stringify(emptyState(NOW))},{
    read(key,store){if(wrote&&key===KEY)throw new Error('read denied');return store.get(key)??null;},
    write(){wrote=true;},
  });
  const loaded=loadState(f.port);
  assert.equal(loaded.ok,true);
  const result=saveState(f.port,{...loaded.value,revision:1});
  assert.equal(result.ok,false);
  assert.equal(result.error.code,'STATE_UNKNOWN');
  assert.equal(result.error.details.state,'unknown');
  assert.equal(f.writes.length,1);
  assert.deepEqual(f.removals,[]);
});

test('partial clear never restores a removed key or overwrites a concurrent writer',()=>{
  for(const concurrent of [false,true]){
    const f=fixture({[KEY]:'current',[LEGACY]:'legacy',unrelated:'keep'},{remove(key,store){
      if(key===LEGACY){if(concurrent)store.set(KEY,'concurrent-writer');throw new Error('denied');}
      store.delete(key);
    }});
    const result=clearPersisted(f.port);
    assert.equal(result.ok,false);
    assert.equal(result.error.code,'PARTIAL_CLEAR');
    assert.equal(result.error.details.state,'unknown');
    assert.deepEqual(result.error.details.removedKeys,[KEY]);
    assert.equal(result.error.details.failedKey,LEGACY);
    assert.equal(f.store.get(KEY),concurrent?'concurrent-writer':undefined);
    assert.equal(f.store.get(LEGACY),'legacy');
    assert.equal(f.store.get('unrelated'),'keep');
    assert.deepEqual(f.writes,[],'clear must never restore any snapshotted value');
  }
});

test('clear detects a key rewritten during deletion and preserves the concurrent bytes',()=>{
  const f=fixture({[KEY]:'current'},{remove(key,store){store.delete(key);if(key===LEGACY)store.set(KEY,'concurrent-writer');}});
  const result=clearPersisted(f.port);
  assert.equal(result.ok,false);
  assert.equal(result.error.code,'PARTIAL_CLEAR');
  assert.equal(result.error.details.state,'unknown');
  assert.deepEqual(result.error.details.removedKeys,[KEY,LEGACY]);
  assert.equal(f.store.get(KEY),'concurrent-writer');
  assert.deepEqual(f.writes,[]);
});

test('clear detects a key that survives remove',()=>{
  const port=createStoragePort({getItem(){return 'still here';},setItem(){},removeItem(){}});
  assert.equal(clearPersisted(port).error.code,'PARTIAL_CLEAR');
});
