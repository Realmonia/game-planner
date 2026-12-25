import {oldPrep as newPrep} from './oldPrep.mjs'
import { setup, forStorage } from '../../src/planning/arsenal.ts'
import { start } from '../../src/planning/model.ts'
const firstSheet = setup({ ...start('fresh'), prep: { ...newPrep('veil'), path: 'road' } })
export const initial = {
  name: '月隐与菈妮',
  cliff: false,
  optional: [],
  checked: [],
  workspace: forStorage(firstSheet, []).workspace,
}
