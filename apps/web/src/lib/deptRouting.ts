export interface DeptRoute {
  label: string;
  email: string;
  portalName: string;
  portalUrl: string;
  helpline: string;
}

export const DEPT_ROUTING: Record<string, DeptRoute> = {
  "Sanitation & Waste": {
    label: "MCD Sanitation & Waste",
    email: "mcd-ithelpdesk@mcd.nic.in",
    portalName: "MCD311 / MCD Online",
    portalUrl: "https://mcdonline.nic.in/",
    helpline: "155305",
  },
  "Water Works": {
    label: "Delhi Jal Board (DJB)",
    email: "grievances-djb@delhi.gov.in",
    portalName: "DJB Grievance Portal",
    portalUrl: "https://delhijalboard.delhi.gov.in/",
    helpline: "1916",
  },
  "Streetlight & Electrical": {
    label: "MCD Electrical / Streetlight",
    email: "mcd-ithelpdesk@mcd.nic.in",
    portalName: "MCD311 / MCD Online",
    portalUrl: "https://mcdonline.nic.in/",
    helpline: "155305",
  },
  "Roads & Civil": {
    label: "MCD Roads & Civil / MoRTH",
    email: "mcd-ithelpdesk@mcd.nic.in",
    portalName: "MCD Online / CPGRAMS",
    portalUrl: "https://pgportal.gov.in/",
    helpline: "155305",
  },
  "General Civic Grievance": {
    label: "CPGRAMS (Central Grievance Portal)",
    email: "cpgrams-darpg@nic.in",
    portalName: "CPGRAMS Portal",
    portalUrl: "https://pgportal.gov.in/",
    helpline: "155305",
  },
};

export function getDeptRoute(category: string): DeptRoute {
  return (
    DEPT_ROUTING[category] || {
      label: "Delhi Civic Corp / CPGRAMS",
      email: "mcd-ithelpdesk@mcd.nic.in",
      portalName: "CPGRAMS Portal",
      portalUrl: "https://pgportal.gov.in/",
      helpline: "155305",
    }
  );
}

export function buildEscalationDraft(ticket: {
  id: string;
  category: string;
  priority: string;
  location: string;
  description: string;
}) {
  return [
    `Subject: [${ticket.priority}] Civic Grievance — ${ticket.category} (Ref: ${ticket.id})`,
    ``,
    `To the Nodal Officer, ${ticket.category},`,
    ``,
    `I am escalating a civic issue logged on ResolveX (Ticket ID: ${ticket.id}).`,
    `Location: ${ticket.location}`,
    `Priority: ${ticket.priority}`,
    ``,
    `Issue Summary:`,
    `${ticket.description}`,
    ``,
    `Please acknowledge and update the resolution timeline.`,
  ].join("\n");
}
