import { ModuleConfig } from '../../shared/types/esg';
import { COMMON_SUGGESTIONS, makeAutoId, num } from './helpers';

export const sustainabilityConfig: ModuleConfig = {
  id: 'sustainability',
  pillar: 'social',
  name: 'Sustainability & People Management',
  shortName: 'Sustainability',
  subtitle: 'Workforce Diversity, Pay Equity, CSR Programs & Community Impact Stewardship',
  badgeLabel: 'PEOPLE',
  subModules: [
    {
      code: 'SPM.E',
      label: 'Equal Pay & Opportunity',
      section: 'Equal Pay & Opportunity',
      iconKey: 'pay',
    },
    {
      code: 'SPM.C',
      label: 'CSR Activities',
      section: 'CSR Activities',
      iconKey: 'handheart',
    },
    {
      code: 'SPM.I',
      label: 'Community Impact Assessment',
      section: 'Community Impact Assessment',
      iconKey: 'impact',
    },
  ],
  sections: [
    'Equal Pay & Opportunity',
    'CSR Activities',
    'Community Impact Assessment',
  ],
  fields: [

    // 4.2 Equal Pay & Opportunity
    {
      key: 'department',
      label: 'Department',
      type: 'select',
      section: 'Equal Pay & Opportunity',
      options: ['HSE & Safety', 'Operations', 'HR', 'Finance', 'IT', 'Admin'],
      required: true,
    },
    {
      key: 'jobRole',
      label: 'Role / Designation',
      type: 'select',
      section: 'Equal Pay & Opportunity',
      options: [
        'Intern / Trainee',
        'Executive / Associate',
        'Engineer / Specialist',
        'Senior Engineer / Lead',
        'Supervisor',
        'Manager',
        'Senior Manager',
        'Director / Head of Department',
        'Admin / Support Staff',
      ],
      placeholder: 'Select Role / Designation',
      required: true,
    },
    {
      key: 'maleMedianPay',
      label: 'Male Avg. Salary (₹)',
      type: 'number',
      section: 'Equal Pay & Opportunity',
      unit: '₹',
      required: true,
    },
    {
      key: 'femaleMedianPay',
      label: 'Female Avg. Salary (₹)',
      type: 'number',
      section: 'Equal Pay & Opportunity',
      unit: '₹',
      required: true,
    },
    {
      key: 'promotionsGiven',
      label: 'Promotions Given',
      type: 'number',
      section: 'Equal Pay & Opportunity',
      required: true,
    },
    {
      key: 'payGapPct',
      label: 'Pay Gap %',
      type: 'auto',
      autoKind: 'calculated',
      section: 'Equal Pay & Opportunity',
      unit: '%',
      hint: 'Auto-calculated: ((Male − Female) / Male) × 100',
    },
    {
      key: 'equalPayStatus',
      label: 'Status',
      type: 'select',
      section: 'Equal Pay & Opportunity',
      options: ['Equal / Compliant', 'Action Needed'],
      required: true,
    },

    // 4.3 CSR Activities (Corporate Social Responsibility)
    // A. General Information
    {
      key: 'csrId',
      label: 'CSR Record ID',
      type: 'auto',
      autoKind: 'generated',
      section: 'CSR Activities',
      hint: 'Auto-generated (CSR-001)',
    },
    {
      key: 'activityTitle',
      label: 'Activity Title',
      type: 'select',
      section: 'CSR Activities',
      options: [
        'Tree Plantation Drive',
        'School Notebook Donation',
        'Free Medical Camp',
        'Blood Donation Camp',
        'Clean Drinking Water Project',
        'Women Skill Training',
        'Plastic-Free Campaign',
        'Disaster Relief Support',
        'Other',
      ],
      placeholder: 'Select Activity Title',
      required: true,
    },
    {
      key: 'activityTitleOther',
      label: 'Custom Activity Title',
      type: 'text',
      section: 'CSR Activities',
      placeholder: 'Enter custom activity title',
      required: false,
      requiredWhen: (v) => v.activityTitle === 'Other',
    },
    {
      key: 'category',
      label: 'Category',
      type: 'select',
      section: 'CSR Activities',
      options: [
        'Education Support',
        'Health & Medical Camp',
        'Environmental Protection',
        'Tree Plantation',
        'Community Development',
        'Women Empowerment',
        'Rural Development',
        'Skill Development',
      ],
      required: true,
    },
    {
      key: 'activityLocation',
      label: 'Activity Location / Village',
      type: 'text',
      section: 'CSR Activities',
      placeholder: 'Village / Town name',
      required: true,
    },
    {
      key: 'activityDate',
      label: 'Date',
      type: 'date',
      section: 'CSR Activities',
      required: true,
    },
    {
      key: 'beneficiariesCount',
      label: 'Beneficiaries Count',
      type: 'number',
      section: 'CSR Activities',
      required: true,
    },
    {
      key: 'status',
      label: 'Status',
      type: 'select',
      section: 'CSR Activities',
      options: ['Planned', 'In Progress', 'Completed'],
      required: true,
    },
    {
      key: 'totalBudget',
      label: 'Total Budget (₹)',
      type: 'number',
      section: 'CSR Activities',
      unit: '₹',
      required: true,
    },
    {
      key: 'spentBudget',
      label: 'Spent Budget (₹)',
      type: 'number',
      section: 'CSR Activities',
      unit: '₹',
      required: true,
    },
    {
      key: 'remainingBudget',
      label: 'Remaining Budget (₹)',
      type: 'auto',
      autoKind: 'calculated',
      section: 'CSR Activities',
      unit: '₹',
      hint: 'Auto-calculated: Total Budget − Spent Budget',
    },

    // 4.4 Community Impact Assessment
    // A. General Information
    {
      key: 'impactId',
      label: 'Assessment ID',
      type: 'auto',
      autoKind: 'generated',
      section: 'Community Impact Assessment',
      hint: 'Auto-generated (CIA-001)',
    },
    {
      key: 'assessmentDate',
      label: 'Assessment Date',
      type: 'date',
      section: 'Community Impact Assessment',
      required: true,
    },
    {
      key: 'department',
      label: 'Department',
      type: 'select',
      section: 'Community Impact Assessment',
      options: COMMON_SUGGESTIONS.departments,
      required: true,
    },
    {
      key: 'siteLocation',
      label: 'Site / Location',
      type: 'select',
      section: 'Community Impact Assessment',
      options: COMMON_SUGGESTIONS.sites,
      required: true,
    },
    {
      key: 'communityName',
      label: 'Community Name',
      type: 'text',
      section: 'Community Impact Assessment',
      required: true,
    },
    {
      key: 'assessmentPeriod',
      label: 'Assessment Period',
      type: 'select',
      section: 'Community Impact Assessment',
      options: ['Monthly', 'Quarterly', 'Yearly'],
      required: true,
    },

    // B. Community Details
    {
      key: 'totalPopulationCovered',
      label: 'Total Population Covered',
      type: 'auto',
      autoKind: 'calculated',
      section: 'Community Impact Assessment',
      hint: 'Auto-calculated: Male + Female',
    },
    {
      key: 'malePopulation',
      label: 'Male Population',
      type: 'number',
      section: 'Community Impact Assessment',
    },
    {
      key: 'femalePopulation',
      label: 'Female Population',
      type: 'number',
      section: 'Community Impact Assessment',
    },
    {
      key: 'numberOfHouseholds',
      label: 'Number of Households',
      type: 'number',
      section: 'Community Impact Assessment',
    },
    {
      key: 'communityType',
      label: 'Community Type',
      type: 'select',
      section: 'Community Impact Assessment',
      options: ['Rural', 'Urban', 'Semi-Urban'],
      required: true,
    },

    // C. Impact Assessment Details
    {
      key: 'impactCategory',
      label: 'Impact Category',
      type: 'select',
      section: 'Community Impact Assessment',
      options: [
        'Employment Opportunities',
        'Education',
        'Healthcare',
        'Environmental Impact',
        'Infrastructure Development',
        'Water & Sanitation',
        'Community Welfare',
      ],
      required: true,
    },
    {
      key: 'impactType',
      label: 'Impact Type',
      type: 'select',
      section: 'Community Impact Assessment',
      options: ['Positive', 'Negative', 'Neutral'],
      required: true,
    },
    {
      key: 'peopleBenefited',
      label: 'People Benefited',
      type: 'number',
      section: 'Community Impact Assessment',
    },
    {
      key: 'peopleAffected',
      label: 'People Affected',
      type: 'number',
      section: 'Community Impact Assessment',
    },
    {
      key: 'impactDescription',
      label: 'Impact Description',
      type: 'textarea',
      section: 'Community Impact Assessment',
    },
    {
      key: 'improvementActions',
      label: 'Improvement Actions',
      type: 'textarea',
      section: 'Community Impact Assessment',
    },

    // D. Assessment & Evidence
    {
      key: 'impactStatus',
      label: 'Assessment Status',
      type: 'select',
      section: 'Community Impact Assessment',
      options: ['Completed', 'In Progress', 'Pending'],
      required: true,
    },
    {
      key: 'communityFeedback',
      label: 'Community Feedback',
      type: 'textarea',
      section: 'Community Impact Assessment',
    },
    {
      key: 'remarks',
      label: 'Remarks',
      type: 'textarea',
      section: 'Community Impact Assessment',
    },
    {
      key: 'supportingDocument',
      label: 'Supporting Documents',
      type: 'file',
      section: 'Community Impact Assessment',
      accept: '.pdf,.doc,.docx,.xls,.xlsx,.csv',
      placeholder: 'Upload supporting documents (PDF, DOCX, XLSX)',
    },
    {
      key: 'communityPhotos',
      label: 'Community Photos',
      type: 'image',
      section: 'Community Impact Assessment',
      accept: 'image/*',
      placeholder: 'Upload community photos (JPG, PNG)',
    },
  ],
  computeAutoFields: (v) => ({
    diversityId:
      v.diversityId && String(v.diversityId).trim() !== ''
        ? String(v.diversityId)
        : makeAutoId('DNI', v.diversityId),
    equalPayId:
      v.equalPayId && String(v.equalPayId).trim() !== ''
        ? String(v.equalPayId)
        : makeAutoId('EPO', v.equalPayId),
    csrId:
      v.csrId && String(v.csrId).trim() !== ''
        ? String(v.csrId)
        : makeAutoId('CSR', v.csrId),
    impactId:
      v.impactId && String(v.impactId).trim() !== ''
        ? String(v.impactId)
        : makeAutoId('CIA', v.impactId),
    // CSR auto-calculations
    remainingBudget: num(v.totalBudget) - num(v.spentBudget),
    // Equal Pay auto-calculation
    payGapPct:
      num(v.maleMedianPay) > 0
        ? (((num(v.maleMedianPay) - num(v.femaleMedianPay)) / num(v.maleMedianPay)) * 100).toFixed(2)
         : 0,
  }),
};