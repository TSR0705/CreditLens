import {
  Home,
  User,
  BarChart3,
  Layers,
  Database,
  FlaskConical,
  Info,
  Scale,
  ClipboardList,
  Users,
  History,
  BookText,
  FileBadge2,
  Activity,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  name: string;
  href: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  { name: "Dashboard", href: "/", icon: Home },
  { name: "Check Loan Risk", href: "/check-risk", icon: User },
  { name: "Understand Results", href: "/understand-results", icon: BarChart3 },
  { name: "Model Performance", href: "/model-performance", icon: Layers },
  { name: "Decision Analysis", href: "/decision-analysis", icon: Scale },
  { name: "Data & Pipeline", href: "/data-pipeline", icon: Database },
  { name: "Research Insights", href: "/research-insights", icon: FlaskConical },
  { name: "Experiments", href: "/experiments", icon: ClipboardList },
  { name: "Fairness Audit", href: "/fairness-audit", icon: Users },
];

export const SUPPORTING_NAV: NavItem[] = [
  { name: "Prediction History", href: "/prediction-history", icon: History },
  { name: "Feature Dictionary", href: "/feature-dictionary", icon: BookText },
  { name: "Model Card", href: "/model-card", icon: FileBadge2 },
  { name: "Calibration Explorer", href: "/calibration", icon: Activity },
];

export const SECONDARY_NAV: NavItem[] = [{ name: "About the Project", href: "/about", icon: Info }];
