import type { SvedocsSearchRecord } from '../core/types.js';
import { yieldToMain } from './yield.js';

/** Publish only complete indexes. Synchronous callers can finish an in-progress
 * cooperative build without indexing records a second time. */
export function createIndexCache<T>(
  create: (records: SvedocsSearchRecord[]) => T,
  add: (index: T, record: SvedocsSearchRecord) => void
) {
  const indexes = new WeakMap<SvedocsSearchRecord[], { index: T; next: number; pending?: Promise<void> }>();

  function stateFor(records: SvedocsSearchRecord[]) {
    let state = indexes.get(records);
    if (!state) {
      state = { index: create(records), next: 0 };
      indexes.set(records, state);
    }
    return state;
  }

  function get(records: SvedocsSearchRecord[]) {
    const state = stateFor(records);
    try {
      while (state.next < records.length) {
        add(state.index, records[state.next]!);
        state.next++;
      }
    } catch (error) {
      indexes.delete(records);
      throw error;
    }
    return state.index;
  }

  async function prepare(records: SvedocsSearchRecord[], cooperative: boolean) {
    if (!cooperative) { get(records); return; }
    const state = stateFor(records);
    if (state.next === records.length || state.pending) return state.pending;
    const build = async () => {
      let start = performance.now();
      while (state.next < records.length) {
        add(state.index, records[state.next]!);
        state.next++;
        if (performance.now() - start >= 8 && state.next < records.length) {
          await yieldToMain();
          start = performance.now();
        }
      }
    };
    state.pending = build();
    try { await state.pending; }
    catch (error) {
      if (indexes.get(records) === state) indexes.delete(records);
      throw error;
    }
    finally { delete state.pending; }
  }

  return { get, prepare };
}
