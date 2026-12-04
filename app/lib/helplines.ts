export interface Helpline { name: string; number: string; tel: string; note: string }

export const HELPLINES: Helpline[] = [
  { name: "Kenya Red Cross", number: "1199", tel: "1199", note: "Toll-free. Mental health and psychosocial support." },
  { name: "Befrienders Kenya", number: "+254 722 178 177", tel: "+254722178177", note: "Call, SMS or WhatsApp. Listed for Monday to Friday." },
  { name: "Childline Kenya", number: "116", tel: "116", note: "For children and young people. Free." },
  { name: "Gender Violence Recovery Centre", number: "0800 720 565", tel: "0800720565", note: "Toll-free. Gender-based violence." },
  { name: "NACADA", number: "1192", tel: "1192", note: "Toll-free. Alcohol and drug abuse." },
];

export const EMERGENCY = [{ label: "Police / ambulance", number: "999" }, { label: "General emergency", number: "112" }];