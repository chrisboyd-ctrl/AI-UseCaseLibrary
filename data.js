// ===== CONSTANTS =====
const FUNCTION_COLORS = {
  finance: '#4f7cff', commercial: '#00d4aa', trading: '#f59e0b',
  hr: '#a855f7', it: '#3b82f6', ops: '#ef4444', legal: '#6b7280', retail: '#10b981'
};

const STATUS_COLORS = {
  approved: '#10b981', pilot: '#3b82f6', experimental: '#a855f7',
  restricted: '#f59e0b', deprecated: '#6b7280'
};

// ===== AGENTS =====
let agents = [
  {
    id: 1, name: "Invoice Processing Agent", icon: "📄",
    owner: "Finance IT", ownerTeam: "Corporate Finance",
    status: "approved", function: "finance", model: "llm", risk: "low",
    description: "Automatically extracts, validates, and routes invoices from email attachments and SharePoint. Reduces manual processing time by 78% with 99.2% accuracy.",
    inputs: "PDF/email invoices, SAP vendor master data",
    outputs: "Structured JSON, SAP posting entries, exception flags",
    integrations: ["SAP S/4HANA", "SharePoint", "Outlook", "ServiceNow"],
    tags: ["accounts-payable", "document-processing", "automation", "finance"],
    maturity: 94, usageCount: 1240, lastUpdated: "Jan 2025",
    value: "Cost savings: ~$2.1M annually",
    semanticKeywords: ["invoice", "accounts payable", "document", "extraction", "processing", "OCR", "billing"]
  },
  {
    id: 2, name: "Customer Churn Predictor", icon: "📉",
    owner: "Commercial Analytics", ownerTeam: "Retail",
    status: "approved", function: "commercial", model: "ml", risk: "low",
    description: "Predicts B2B customer churn probability 90 days in advance using historical usage, payment, and engagement data. Enables proactive account management.",
    inputs: "CRM data, billing history, support tickets, usage metrics",
    outputs: "Churn probability score, risk tier, recommended interventions",
    integrations: ["Salesforce", "Snowflake", "PowerBI"],
    tags: ["churn", "prediction", "customer-retention", "ML", "commercial"],
    maturity: 88, usageCount: 340, lastUpdated: "Feb 2025",
    value: "Estimated $5M+ ARR retention",
    semanticKeywords: ["churn", "customer", "retention", "predict", "attrition", "commercial", "sales"]
  },
  {
    id: 3, name: "Energy Trading Risk Monitor", icon: "⚡",
    owner: "Trading Risk Desk", ownerTeam: "Trading",
    status: "approved", function: "trading", model: "ml", risk: "high",
    description: "Real-time monitoring of trading position risk with anomaly detection. Alerts risk managers when positions approach VaR limits or exhibit unusual patterns.",
    inputs: "Live position feeds, market data, historical VaR models",
    outputs: "Risk alerts, VaR breach predictions, position summaries",
    integrations: ["Murex", "Bloomberg", "Risk Engine API"],
    tags: ["trading", "risk", "VaR", "real-time", "anomaly-detection"],
    maturity: 76, usageCount: 89, lastUpdated: "Dec 2024",
    value: "Prevented 3 major VaR breaches in Q4 2024",
    semanticKeywords: ["trading", "risk", "VaR", "energy", "position", "market", "financial risk"]
  },
  {
    id: 4, name: "Contract Clause Analyzer", icon: "📋",
    owner: "Legal & Compliance", ownerTeam: "Legal",
    status: "approved", function: "it", model: "llm", risk: "medium",
    description: "Reviews commercial contracts for non-standard clauses, liability risks, and compliance issues. Flags items for legal review and suggests standard language.",
    inputs: "Contract PDFs, Word documents",
    outputs: "Risk summary, flagged clauses, redline suggestions",
    integrations: ["SharePoint", "DocuSign", "iManage"],
    tags: ["legal", "contracts", "NLP", "compliance", "document-review"],
    maturity: 82, usageCount: 215, lastUpdated: "Jan 2025",
    value: "80% reduction in initial review time",
    semanticKeywords: ["contract", "legal", "clause", "compliance", "document", "review", "liability"]
  },
  {
    id: 5, name: "Retail Demand Forecaster", icon: "🏪",
    owner: "Retail Operations", ownerTeam: "Retail",
    status: "pilot", function: "commercial", model: "ml", risk: "low",
    description: "Forecasts energy demand for retail customers using weather data, historical consumption, and market signals. Currently piloting across 3 regions.",
    inputs: "Historical consumption data, weather API, customer segments",
    outputs: "72-hour demand forecast, confidence intervals, trend analysis",
    integrations: ["Snowflake", "Weather API", "BI Dashboard"],
    tags: ["forecasting", "demand", "retail", "ML", "energy"],
    maturity: 61, usageCount: 42, lastUpdated: "Feb 2025",
    value: "Pilot: 15% improvement in forecast accuracy",
    semanticKeywords: ["demand", "forecast", "retail", "consumption", "energy", "prediction", "planning"]
  },
  {
    id: 6, name: "HR Onboarding Assistant", icon: "👥",
    owner: "HR Technology", ownerTeam: "HR",
    status: "pilot", function: "hr", model: "llm", risk: "low",
    description: "Guides new employees through onboarding tasks, answers policy questions, and coordinates with IT for access provisioning. Available 24/7 via Teams.",
    inputs: "Employee data, HR policy docs, IT ticketing system",
    outputs: "Task checklists, policy answers, IT tickets, completion tracking",
    integrations: ["Workday", "Microsoft Teams", "ServiceNow"],
    tags: ["HR", "onboarding", "chatbot", "employee-experience", "automation"],
    maturity: 55, usageCount: 127, lastUpdated: "Jan 2025",
    value: "Saves 8hrs of HR time per new hire",
    semanticKeywords: ["HR", "onboarding", "employee", "hiring", "new hire", "training", "talent"]
  },
  {
    id: 7, name: "IT Incident Classifier", icon: "🔧",
    owner: "IT Operations", ownerTeam: "IT",
    status: "pilot", function: "it", model: "ml", risk: "low",
    description: "Automatically classifies and routes IT incidents to the correct support team, reducing mean time to resolution by 40% through intelligent triage.",
    inputs: "ServiceNow tickets, historical incident data, system logs",
    outputs: "Priority classification, team routing, similar incident suggestions",
    integrations: ["ServiceNow", "Jira", "PagerDuty", "Splunk"],
    tags: ["IT", "incident-management", "classification", "triage", "ITSM"],
    maturity: 68, usageCount: 892, lastUpdated: "Feb 2025",
    value: "40% reduction in MTTR",
    semanticKeywords: ["IT", "incident", "support", "ticket", "ITSM", "helpdesk", "classification"]
  },
  {
    id: 8, name: "Regulatory Report Generator", icon: "📊",
    owner: "Compliance Reporting", ownerTeam: "Corporate",
    status: "experimental", function: "finance", model: "llm", risk: "high",
    description: "Drafts FERC, CFTC, and state regulatory reports from structured data. Currently in experimental phase — requires mandatory human review before submission.",
    inputs: "Trading data, financial records, regulatory templates",
    outputs: "Draft regulatory reports, data validation flags",
    integrations: ["Murex", "Oracle Financials", "Regulatory portals"],
    tags: ["regulatory", "compliance", "reporting", "FERC", "CFTC"],
    maturity: 32, usageCount: 14, lastUpdated: "Feb 2025",
    value: "Under evaluation — high value if validated",
    semanticKeywords: ["regulatory", "compliance", "report", "FERC", "CFTC", "legal", "audit"]
  },
  {
    id: 9, name: "Carbon Emissions Tracker", icon: "🌿",
    owner: "Sustainability Office", ownerTeam: "Corporate",
    status: "experimental", function: "ops", model: "ml", risk: "medium",
    description: "Tracks Scope 1, 2, and 3 carbon emissions across operations using real-time data from plant systems, fleet management, and supply chain. Experimental phase.",
    inputs: "Plant sensor data, fleet telematics, procurement data",
    outputs: "Emissions dashboard, forecast projections, offset recommendations",
    integrations: ["OSIsoft PI", "Fleet Management System", "Procurement APIs"],
    tags: ["sustainability", "ESG", "carbon", "emissions", "Scope-3"],
    maturity: 28, usageCount: 8, lastUpdated: "Jan 2025",
    value: "ESG reporting alignment potential",
    semanticKeywords: ["carbon", "emissions", "sustainability", "ESG", "environment", "green", "scope"]
  },
  {
    id: 10, name: "Sales Proposal Writer", icon: "✍️",
    owner: "Commercial Sales", ownerTeam: "Commercial",
    status: "experimental", function: "commercial", model: "llm", risk: "low",
    description: "Generates customized energy sales proposals using customer data, product catalog, and pricing models. Experimental — sales team testing accuracy of pricing outputs.",
    inputs: "Customer profile, product catalog, pricing model, historical deals",
    outputs: "Draft proposals, pricing summaries, competitive positioning",
    integrations: ["Salesforce", "CPQ System", "SharePoint"],
    tags: ["sales", "proposals", "LLM", "commercial", "content-generation"],
    maturity: 38, usageCount: 31, lastUpdated: "Feb 2025",
    value: "Reduces proposal time from 4hrs to 30min",
    semanticKeywords: ["sales", "proposal", "commercial", "pricing", "customer", "outreach", "RFP"]
  },
  {
    id: 11, name: "Plant Maintenance Predictor", icon: "🏭",
    owner: "Generation Operations", ownerTeam: "Operations",
    status: "restricted", function: "ops", model: "ml", risk: "high",
    description: "Predicts equipment failure in power generation assets using IoT sensor data. Currently restricted pending safety validation framework completion.",
    inputs: "IoT sensor streams, maintenance logs, equipment specs",
    outputs: "Failure probability scores, maintenance recommendations",
    integrations: ["OSIsoft PI", "SAP PM", "Maximo"],
    tags: ["predictive-maintenance", "IoT", "safety", "operations", "ML"],
    maturity: 71, usageCount: 0, lastUpdated: "Nov 2024",
    value: "Blocked — estimated $8M value if approved",
    semanticKeywords: ["maintenance", "equipment", "IoT", "predictive", "plant", "sensor", "failure"]
  },
  {
    id: 12, name: "Legacy NLP Classifier v1", icon: "🗂️",
    owner: "Data Science", ownerTeam: "IT",
    status: "deprecated", function: "it", model: "ml", risk: "low",
    description: "Original text classification model for customer communications. Deprecated in favor of LLM-based Contract Clause Analyzer. Retained for audit history.",
    inputs: "Text documents",
    outputs: "Category labels",
    integrations: ["Legacy CRM"],
    tags: ["deprecated", "NLP", "classification", "legacy"],
    maturity: 90, usageCount: 0, lastUpdated: "Jun 2024",
    value: "Superseded by Agent #4",
    semanticKeywords: ["text", "classification", "NLP", "legacy", "documents"]
  }
];
