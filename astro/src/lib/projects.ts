export interface Project {
  name: string;
  description: string;
  href?: string;
  tag?: string;
}

export const projects: Project[] = [
  {
    name: "sre-agent-skills",
    href: "https://github.com/jpenagg/sre-agent-skills",
    description: "Reusable agent workflows for everyday SRE work.",
  },
  {
    name: "draftops",
    tag: "private",
    description: "Real-time fantasy basketball draft board with MCP & REST AI agent integration.",
  },
  {
    name: "omarchy-lawn",
    href: "https://github.com/jpenagg/omarchy-lawn",
    description: "Omarchy shell plugin for mowing windows, soil temperature, rain, frost dates, and a lawn calendar.",
  },
];
