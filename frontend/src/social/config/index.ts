import { ModuleConfig, SocialModuleId } from '../../shared/types/esg';
import { employeeDetailsConfig, employeeWelfareConfig } from './employeeConfig';
import { safetyConfig } from './safetyConfig';
import { sustainabilityConfig } from './sustainabilityConfig';
import { poshConfig } from './poshConfig';

export const SOCIAL_MODULE_CONFIGS: Record<SocialModuleId, ModuleConfig> = {
  employeeDetails: employeeDetailsConfig,
  employeeWelfare: employeeWelfareConfig,
  safety: safetyConfig,
  sustainability: sustainabilityConfig,
  posh: poshConfig,
};

export const SOCIAL_MODULE_ORDER: SocialModuleId[] = [
  'employeeDetails',
  'employeeWelfare',
  'safety',
  'sustainability',
];
