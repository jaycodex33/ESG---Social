import { EsgRecord, ModuleId } from '../types/esg';
import { SOCIAL_DEFAULT_RECORDS } from '../../social';

export const DEFAULT_RECORDS: Record<ModuleId, EsgRecord[]> = {
  ...SOCIAL_DEFAULT_RECORDS,
};
