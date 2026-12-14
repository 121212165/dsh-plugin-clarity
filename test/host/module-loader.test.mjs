import { methods } from '../../src/content.mjs';
import { recommend } from '../../src/recommendation.mjs';
import { addCheckin, addSession, deleteRecord, emptyState, parseStored, serializeState } from '../../src/domain.mjs';
import { createStoragePort, loadState, saveState, clearPersisted } from '../../src/storage.mjs';

export const runtimeContracts = Object.freeze({ methods: methods.length, moduleLoaderId: 'dsh-plugin-clarity', checks: [recommend, addCheckin, addSession, deleteRecord, emptyState, parseStored, serializeState, createStoragePort, loadState, saveState, clearPersisted].length });
