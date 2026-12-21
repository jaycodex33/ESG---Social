import { ModuleConfig, ModuleId } from '../types/esg';
import { SOCIAL_MODULE_CONFIGS, SOCIAL_MODULE_ORDER } from '../../social';

export const MODULE_CONFIGS: Record<ModuleId, ModuleConfig> = SOCIAL_MODULE_CONFIGS;
export const MODULE_ORDER: ModuleId[] = [...SOCIAL_MODULE_ORDER];
export { SOCIAL_MODULE_ORDER };
