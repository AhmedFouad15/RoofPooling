export interface GlossaryEntry {
  title: string;
  description: string;
}

export const GLOSSARY = {
  // Core platform & concepts
  solarPool: {
    title: 'Solar Pool',
    description:
      'A group of neighboring buildings that share solar panels on the sunniest roofs and a single shared battery, lowering electricity costs for everyone.',
  },
  solarHost: {
    title: 'Solar Host Building',
    description:
      'A sunny building chosen to carry solar panels on its roof. It earns extra bill credits for sharing its roof space with the neighborhood.',
  },
  offTaker: {
    title: 'Shared Energy Member (Off-Taker)',
    description:
      'A neighboring building—such as a shaded roof—that receives lower-cost solar power from the shared pool without installing panels on its own roof.',
  },
  bess: {
    title: 'Shared Battery (BESS)',
    description:
      'Battery Energy Storage System. Stores extra midday sunshine in a single community battery so buildings can use clean power during evening peak hours.',
  },
  bessHub: {
    title: 'Battery Location (Hub)',
    description:
      'The safest roadside spot placed near the center of the solar group to keep underground cables short, cool, and compliant with safety clearances.',
  },
  eaas: {
    title: 'Energy-as-a-Service (EaaS)',
    description:
      'A zero-upfront-cost plan where an investor pays for and maintains the solar panels and battery, and residents simply pay a lower monthly rate for the clean power they use.',
  },
  spv: {
    title: 'Project Investor (SPV)',
    description:
      'Special Purpose Vehicle—a dedicated project company that finances, builds, and operates the solar pool in exchange for steady electricity payments.',
  },
  hoa: {
    title: 'HOA / Compound Management',
    description:
      'The homeowners association or building management committee that coordinates roof access, shared billing, and common-area power savings.',
  },
  epc: {
    title: 'Solar EPC',
    description:
      'Engineering, Procurement, and Construction contractor—the technical team that designs, buys equipment for, and installs the solar and battery system.',
  },
  ppaCredit: {
    title: 'Host Roof Credit (+10%)',
    description:
      'An extra 10% electricity bill discount given to buildings that host solar panels on their roof, rewarding them for sharing space with neighbors.',
  },

  // Units & electrical metrics
  kwp: {
    title: 'Solar Size (kWp)',
    description:
      'Kilowatt-peak—the maximum power output of the solar panels under full midday sunlight.',
  },
  kwh: {
    title: 'Energy (kWh)',
    description:
      'Kilowatt-hour—a standard unit of electricity used on utility bills. Running a 1 kW air conditioner for 1 hour uses 1 kWh.',
  },
  mwh: {
    title: 'Annual Energy (MWh)',
    description:
      'Megawatt-hour—equals 1,000 kWh. Used to show total yearly electricity produced across many buildings.',
  },
  usableArea: {
    title: 'Usable Roof Area',
    description:
      'The flat, clear roof space left after subtracting stairs, water tanks, AC units, and safety setbacks where solar panels can safely fit.',
  },
  solarScore: {
    title: 'Solar Score (0–100)',
    description:
      'A simple rating of how good a roof is for solar panels, combining sunlight hours, shade from nearby buildings, and usable space.',
  },
  shadingLoss: {
    title: 'Annual Shading Loss',
    description:
      'The percentage of yearly sunlight blocked by taller neighboring buildings or roof structures. Lower shading means more electricity.',
  },
  dcAcRatio: {
    title: 'DC / AC Ratio',
    description:
      'The panel capacity (DC) divided by inverter capacity (AC). Keeping it near 1.15–1.25 captures more morning and afternoon energy without wasting inverter cost.',
  },
  mppt: {
    title: 'MPPT Trackers',
    description:
      'Maximum Power Point Trackers inside an inverter. Multiple trackers let panels facing different directions or partial shade keep producing at peak output.',
  },
  inverter: {
    title: 'Solar Inverter',
    description:
      'Converts direct current (DC) electricity from rooftop solar panels into standard alternating current (AC) power used by home appliances and the grid.',
  },

  // Optimization & dispatch
  optimizationStrategy: {
    title: 'Optimization Plan',
    description:
      'Lets you choose the main goal for the system: lowest electricity price, best overall balance, or maximum total clean energy.',
  },
  paretoOptimal: {
    title: 'Balanced (Pareto Optimal)',
    description:
      'The sweet spot where you get strong bill savings, fast payback, and high evening coverage without overspending on an oversized battery.',
  },
  waterFillingEms: {
    title: 'Smart Daily Battery Schedule',
    description:
      'Automatically stores extra solar power around midday and releases it in the evening to cut expensive grid peaks (using a "water-filling" control algorithm).',
  },
  scr: {
    title: 'Self-Consumption (SCR)',
    description:
      'The share of solar electricity used directly inside the neighborhood rather than sent away or wasted. Higher percentages mean better bill savings.',
  },
  peakShave: {
    title: 'Evening Peak Shave',
    description:
      'How much the shared battery lowers the neighborhood’s highest evening demand from the utility grid, easing strain on local transformers.',
  },
  soc: {
    title: 'Battery Charge Level (SoC)',
    description:
      'State of Charge—shows how full the shared battery is from 0% (empty) to 100% (full) at each hour of the day.',
  },
  efc: {
    title: 'Battery Cycles per Year (EFC)',
    description:
      'Equivalent Full Cycles—how many times the battery completes a full charge-and-discharge per year. Modern LFP batteries handle 6,000+ cycles (15+ years).',
  },
  lfp: {
    title: 'LFP Battery Chemistry',
    description:
      'Lithium Iron Phosphate—a very safe, long-lasting battery type that resists overheating and is widely used in hot climates like Egypt.',
  },
  liquidCooling: {
    title: 'Liquid-Cooled vs. Air-Cooled',
    description:
      'Liquid cooling pumps chilled fluid around battery cells to keep them safe during 45°C summer heatwaves without cutting power output.',
  },
  coolingParasitic: {
    title: 'Cooling Power Used',
    description:
      'The small amount of electricity the battery’s own cooling unit consumes to keep cells at a safe temperature during hot days.',
  },
  bmsDerated: {
    title: 'Heat-Limited Hours',
    description:
      'Hours per year when extreme heat forces the battery management system (BMS) to throttle power output to protect the cells.',
  },
  bessRatio: {
    title: 'Battery Size Ratio (kWh / kWp)',
    description:
      'How many hours of battery storage are paired with each kWp of solar panels. Around 1.0 kWh per kWp typically gives the best value.',
  },

  // Financials
  capex: {
    title: 'Total Upfront Cost (CAPEX)',
    description:
      'Capital Expenditure—the full turnkey cost to buy and install the solar panels, inverters, shared battery, cables, and safety gear.',
  },
  lcoe: {
    title: 'Energy Cost per kWh (LCOE)',
    description:
      'Levelized Cost of Energy—the average cost of every kWh produced over 25 years, including equipment and upkeep. Compare this against your utility tariff.',
  },
  irr: {
    title: 'Annual Return (IRR)',
    description:
      'Internal Rate of Return—the yearly percentage return earned on the investment over the project’s 25-year lifetime.',
  },
  payback: {
    title: 'Payback Period',
    description:
      'How many years of electricity bill savings it takes to recover the original installation cost.',
  },
  egypteraCap: {
    title: '500 kW License-Exempt Limit',
    description:
      'Under Egypt’s Electricity Law 87, solar systems kept under 500 kW avoid lengthy commercial power-plant licensing and connect faster.',
  },
  egypteraCircular: {
    title: 'EgyptERA Self-Consumption Rules',
    description:
      'Egypt’s electricity regulator rules (Circular 3/2023) governing private solar systems, behind-the-meter sharing, and grid export fees.',
  },
  zeroExport: {
    title: 'Zero-Export Mode',
    description:
      'All solar power is used locally inside the buildings or stored in the battery—none is pushed back into the public grid, avoiding export fees.',
  },
  anchoredBom: {
    title: 'Priced Equipment Subtotal',
    description:
      'The verified hardware cost of major components (panels, inverters, battery, and cables) backed by real supplier quotes.',
  },
  unallocatedEpc: {
    title: 'Installation & Site Work',
    description:
      'Remaining budget for mounting frames, trenching, electrical panels, installation labor, permits, and contingency.',
  },

  // Cabling, Siting & GIS
  voltageDrop: {
    title: 'Cable Voltage Drop (ΔV)',
    description:
      'The slight drop in voltage as electricity travels through underground cables. International standard IEC 60364 keeps this under 3% for safety and efficiency.',
  },
  i2rLoss: {
    title: 'Cable Power Loss (I²R)',
    description:
      'The small share of electricity lost as heat in underground wires. Grouping nearby roofs keeps cables shorter and cuts this loss.',
  },
  roadSetback: {
    title: 'Road Clearance',
    description:
      'Distance from the street edge to ensure the battery cabinet never blocks traffic or emergency vehicles (minimum 2.5 meters).',
  },
  roofClearance: {
    title: 'Building Clearance',
    description:
      'Safety gap kept between the shared battery cabinet and nearby building walls for fire safety and maintenance access.',
  },
  demSlope: {
    title: 'Ground Slope (DEM)',
    description:
      'Terrain steepness measured from satellite elevation data (Digital Elevation Model). Flat ground under 8% slope avoids costly concrete grading.',
  },
  syncLock: {
    title: 'Camera Sync Lock',
    description:
      'When turned on, rotating, zooming, or panning one 3D map moves the other map by the exact same amount for easy side-by-side comparison.',
  },
  transformerRelief: {
    title: 'Transformer Relief',
    description:
      'Reduces peak electrical load on the neighborhood’s main utility transformer during hot evenings, lowering outage risk and upgrade costs.',
  },
  dataProvenance: {
    title: 'Verified Data Sources',
    description:
      'Built from real 3D building footprints, satellite ground elevation, and European PVGIS hourly solar weather data for New Cairo.',
  },
} as const satisfies Record<string, GlossaryEntry>;

export type GlossaryKey = keyof typeof GLOSSARY;
