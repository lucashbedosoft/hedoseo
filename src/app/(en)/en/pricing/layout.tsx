import "@/components/hedo/hedo.css";
import { hedoFonts } from "@/components/hedo/fonts";

export default function PricingLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className={hedoFonts}>{children}</div>;
}
