const { connectDB } = require('./db');
const { User, Collector, Category, Complaint, Counter } = require('./models');
const { hashPassword } = require('./auth');

const SEED_USERS = [
  { username: 'mayank', password: 'password', role: 'resident', name: 'Mayank Jaroliya', roll: '0827CS241147', phone: '9876543210', email: 'mayank.cs24@acropolis.in', avatar: 'MJ' },
  { username: 'nikhil', password: 'password', role: 'resident', name: 'Nikhil Joshi', roll: '0827CS241164', phone: '9876543211', email: 'nikhil.cs24@acropolis.in', avatar: 'NJ' },
  { username: 'madhav', password: 'password', role: 'resident', name: 'Madhav Sharma', roll: '0827CS241139', phone: '9876543212', email: 'madhav.cs24@acropolis.in', avatar: 'MS' },
  { username: 'uves', password: 'password', role: 'resident', name: 'Mohd Uves', roll: '0827CS241153', phone: '9876543213', email: 'uves.cs24@acropolis.in', avatar: 'MU' },
  { username: 'admin', password: 'adminpassword', role: 'admin', name: 'Prof. Prateek Shah', roll: 'Faculty Guide', phone: '9826012345', email: 'swachh.admin@acropolis.in', avatar: 'PS' },
  { username: 'collector1', password: 'password', role: 'collector', name: 'Ramesh Kumar', roll: 'Staff #C101', phone: '9811122233', email: 'ramesh.waste@acropolis.in', avatar: 'RK' },
  { username: 'collector2', password: 'password', role: 'collector', name: 'Sunita Devi', roll: 'Staff #C102', phone: '9811122244', email: 'sunita.waste@acropolis.in', avatar: 'SD' }
];

const SEED_COLLECTORS = [
  { id: 'C101', name: 'Ramesh Kumar', phone: '+91 98111-22233', area: 'Academic Block A & Canteen', status: 'Active', tasks: 42, rating: 4.8 },
  { id: 'C102', name: 'Sunita Devi', phone: '+91 98111-22244', area: 'Boys & Girls Hostel Complex', status: 'Active', tasks: 38, rating: 4.9 },
  { id: 'C103', name: 'Rajesh Verma', phone: '+91 98111-22255', area: 'Central Library & CS Dept', status: 'Active', tasks: 29, rating: 4.7 },
  { id: 'C104', name: 'Anil Yadav', phone: '+91 98111-22266', area: 'Mechanical Workshop & Sports Ground', status: 'Active', tasks: 35, rating: 4.6 },
  { id: 'C105', name: 'Vikram Singh', phone: '+91 98111-22277', area: 'Admin Block & Auditorium', status: 'On Leave', tasks: 22, rating: 4.5 }
];

const SEED_CATEGORIES = [
  { id: 1, name: 'Apple / Fruit & Vegetable Peels', category: 'Wet', binColor: 'green', icon: '🍎', disposalGuide: 'Throw directly into green bin; remove any plastic stickers.', recyclingTip: 'Decomposes in 14–21 days. Turned into rich organic vermicompost for campus gardens.' },
  { id: 2, name: 'Leftover Cooked Food & Rice', category: 'Wet', binColor: 'green', icon: '🍚', disposalGuide: 'Drain excess gravy/curry liquid; discard solid food into green bin.', recyclingTip: 'Processed in bio-methanation plant to generate compressed biogas (CBG).' },
  { id: 3, name: 'Egg Shells', category: 'Wet', binColor: 'green', icon: '🥚', disposalGuide: 'Crush gently to speed up microbial breakdown and place in wet bin.', recyclingTip: 'Rich in pure calcium carbonate; neutralizes acidic soil in nursery beds.' },
  { id: 4, name: 'Used Tea Bags & Coffee Grounds', category: 'Wet', binColor: 'green', icon: '☕', disposalGuide: 'Remove metal staple pins or nylon mesh tags before disposal.', recyclingTip: 'Coffee grounds provide nitrogen and act as a natural pest and ant repellant.' },
  { id: 5, name: 'Dry Fallen Leaves & Lawn Grass', category: 'Wet', binColor: 'green', icon: '🍂', disposalGuide: 'Gather in brown paper bags or compost sacks; never burn.', recyclingTip: 'Essential "brown carbon" layer for hot compost piles; prevents open-air smoke smog.' },
  { id: 6, name: 'Rotten Bread & Bakery Scraps', category: 'Wet', binColor: 'green', icon: '🍞', disposalGuide: 'Discard promptly into green bin before mould spores aerosolize.', recyclingTip: 'Rapidly fermentable biomass suitable for rapid microbial composting.' },
  { id: 7, name: 'Coconut Shells & Husk', category: 'Wet', binColor: 'green', icon: '🥥', disposalGuide: 'Place in designated green organic collection crate.', recyclingTip: 'Shredded into coco peat for water retention in saplings, or pyrolyzed to biochar.' },
  { id: 8, name: 'Greasy Pizza Box (Soiled Bottom)', category: 'Wet', binColor: 'green', icon: '🍕', disposalGuide: 'Tear off oil-soaked cardboard for compost (clean dry lid goes to Blue bin).', recyclingTip: 'Oil and cheese bind to paper fibres and spoil pulp mills, but compost safely.' },
  { id: 9, name: 'PET Water & Beverage Bottles', category: 'Dry', binColor: 'blue', icon: '🍶', disposalGuide: 'Empty residual liquid, crush bottle flat to save 75% volume, replace cap.', recyclingTip: '100% recyclable. Pellets are spun into polyester yarn for t-shirts and fleece.' },
  { id: 10, name: 'Cardboard Boxes & Delivery Cartons', category: 'Dry', binColor: 'blue', icon: '📦', disposalGuide: 'Remove plastic tape if possible, flatten cardboard, keep dry.', recyclingTip: 'Can be re-pulped up to 5–7 times into egg cartons, kraft paper, and packing board.' },
  { id: 11, name: 'Assignment Sheets & Notebook Paper', category: 'Dry', binColor: 'blue', icon: '📄', disposalGuide: 'Keep clean, dry and unsoiled. Place into blue paper recycling bin.', recyclingTip: 'Saves 17 mature trees and 7,000 gallons of water per metric ton of recycled paper.' },
  { id: 12, name: 'Aluminium Soda & Energy Drink Cans', category: 'Dry', binColor: 'blue', icon: '🥫', disposalGuide: 'Rinse out sweet drink residue, squash flat, throw into blue bin.', recyclingTip: 'Aluminium is infinitely recyclable with 95% energy savings compared to raw bauxite.' },
  { id: 13, name: 'Glass Bottles & Food Jars', category: 'Dry', binColor: 'blue', icon: '🍾', disposalGuide: 'Rinse thoroughly, do not shatter, place carefully into dry bin.', recyclingTip: 'Glass can be melted and remoulded endlessly with zero degradation in material purity.' },
  { id: 14, name: 'Chips Packets & Multilayer Plastic', category: 'Dry', binColor: 'blue', icon: '🍿', disposalGuide: 'Ensure packet is empty and dry before discarding into blue bin.', recyclingTip: 'Used as alternative fuel (RDF) in cement kilns and high-grade polymer asphalt roads.' },
  { id: 15, name: 'Tetra Pak Milk & Juice Cartons', category: 'Dry', binColor: 'blue', icon: '🧃', disposalGuide: 'Unfold flaps, rinse clean and flatten completely.', recyclingTip: 'Hydro-pulpers separate paper (80%), polyethylene (15%) and aluminium foil (5%).' },
  { id: 16, name: 'Shampoo & Detergent Bottles (HDPE)', category: 'Dry', binColor: 'blue', icon: '🧴', disposalGuide: 'Rinse thoroughly, reinstall pump/cap, place in blue bin.', recyclingTip: 'HDPE plastic is shredded into composite lumber, trash bins, and piping.' },
  { id: 17, name: 'Old Newspaper & College Magazines', category: 'Dry', binColor: 'blue', icon: '📰', disposalGuide: 'Bundle neatly with twine; keep away from dampness.', recyclingTip: 'Re-pulped and de-inked to produce fresh daily newsprint and cardboard cores.' },
  { id: 18, name: 'Disposable Paper Cups (Unsoiled)', category: 'Dry', binColor: 'blue', icon: '🥤', disposalGuide: 'Empty residual coffee/tea, place in dry blue recycling receptacle.', recyclingTip: 'High-grade virgin wood fibre extracted after stripping thin poly-lining.' },
  { id: 19, name: 'AA / AAA / Button Cell Batteries', category: 'Hazard', binColor: 'red', icon: '🔋', disposalGuide: 'Wrap terminals with tape to prevent short-circuit sparks; red bin only.', recyclingTip: 'Contains toxic cadmium, nickel, and lead. Chemicals contaminate groundwater if landfilled.' },
  { id: 20, name: 'CFL Bulbs & Fluorescent Tubes', category: 'Hazard', binColor: 'red', icon: '💡', disposalGuide: 'Do NOT crush or break. Handle gently and place in red hazardous bin.', recyclingTip: 'Contains neurotoxic mercury vapour. Recycled in vacuum chambers to extract mercury safely.' },
  { id: 21, name: 'Expired Medicines & Tablet Strips', category: 'Hazard', binColor: 'red', icon: '💊', disposalGuide: 'Keep in original blister strips; never flush down the toilet or sink.', recyclingTip: 'Prevents active antibiotics and hormones from contaminating municipal drinking water.' },
  { id: 22, name: 'Used Sanitary Napkins & Diapers', category: 'Hazard', binColor: 'red', icon: '🩹', disposalGuide: 'Wrap securely in newspaper, mark with a red cross, place in red bin.', recyclingTip: 'Mandatory under SWM Rules 2016. High-temperature incinerated at 1050°C.' },
  { id: 23, name: 'Discarded Syringes & Blood Lancets', category: 'Hazard', binColor: 'red', icon: '💉', disposalGuide: 'Store strictly in puncture-resistant rigid container before red bin drop.', recyclingTip: 'Bio-medical sharps require autoclaving and shredding to safeguard sanitation staff.' },
  { id: 24, name: 'Smartphone / Laptop Li-Ion Battery', category: 'Hazard', binColor: 'red', icon: '📱', disposalGuide: 'Deposit into campus hazardous e-waste kiosk; keep away from heat.', recyclingTip: 'Hydrometallurgical extraction recovers cobalt, nickel, and lithium for next-gen batteries.' },
  { id: 25, name: 'Insecticide & Mosquito Spray Cans', category: 'Hazard', binColor: 'red', icon: '🧯', disposalGuide: 'Ensure pressure is fully discharged; do not puncture or incinerate.', recyclingTip: 'Aerosol propellant gases pose violent flash-fire risk inside mechanical waste shredders.' },
  { id: 26, name: 'Broken Glass & Chemical Beakers', category: 'Hazard', binColor: 'red', icon: '🧪', disposalGuide: 'Wrap in thick corrugated cardboard or puncture box; label clearly.', recyclingTip: 'Protects waste collectors from severe lacerations and potential chemical contamination.' },
  { id: 27, name: 'E-Waste: Cables, Keyboards, Mice', category: 'Hazard', binColor: 'red', icon: '🔌', disposalGuide: 'Drop off at CSE Hardware lab collection point or red hazard bin.', recyclingTip: 'Recovers precious copper, silver, and gold while keeping flame retardants out of soil.' },
  { id: 28, name: 'Chemical Solvents & Paint Residue', category: 'Hazard', binColor: 'red', icon: '🎨', disposalGuide: 'Keep tightly sealed in original container; place in chemical hazard bin.', recyclingTip: 'Volatile organic compounds (VOCs) are blended for industrial energy recovery.' }
];

const SEED_COMPLAINTS = [
  { id: 101, location: 'Block A — Near Canteen', wasteType: 'Wet', description: 'Overflowing food waste bin near food court entrance. Emits foul smell and attracts flies.', status: 'Pending', collectorId: '', collectorName: 'Unassigned', submittedBy: 'Nikhil Joshi (0827CS241164)', createdAt: '2026-11-15 09:15', resolvedAt: null, urgency: 'Urgent', photo: '', remarks: 'Awaiting admin assignment.' },
  { id: 102, location: 'Hostel 2 — Ground Floor', wasteType: 'Dry', description: 'Large pile of discarded cardboard boxes and parcel packing material after e-commerce deliveries.', status: 'Assigned', collectorId: 'C102', collectorName: 'Sunita Devi', submittedBy: 'Madhav Sharma (0827CS241139)', createdAt: '2026-11-15 10:30', resolvedAt: null, urgency: 'Normal', photo: '', remarks: 'Collector dispatched with cargo cart.' },
  { id: 103, location: 'Central Library — Reading Hall 1', wasteType: 'Dry', description: 'Paper shredder bins completely full and empty soda cans left on student study desks.', status: 'Resolved', collectorId: 'C103', collectorName: 'Rajesh Verma', submittedBy: 'Mohd Uves (0827CS241153)', createdAt: '2026-11-14 14:20', resolvedAt: '2026-11-14 16:45', urgency: 'Normal', photo: '', remarks: 'Recyclable paper baled and sent to MRF.' },
  { id: 104, location: 'Mechanical Workshop — CNC Lab', wasteType: 'Hazard', description: 'Discarded machine lubricating coolant cans and grease-soaked rags beside pathway.', status: 'Pending', collectorId: '', collectorName: 'Unassigned', submittedBy: 'Mayank Jaroliya (0827CS241147)', createdAt: '2026-11-15 11:05', resolvedAt: null, urgency: 'Urgent', photo: '', remarks: 'Chemical safety priority flag triggered.' },
  { id: 105, location: 'CS Department — 3rd Floor Lab 4', wasteType: 'Hazard', description: 'Swollen UPS batteries and burned power strip cords left near server rack door.', status: 'Assigned', collectorId: 'C103', collectorName: 'Rajesh Verma', submittedBy: 'Nikhil Joshi (0827CS241164)', createdAt: '2026-11-15 11:45', resolvedAt: null, urgency: 'High', photo: '', remarks: 'E-waste container scheduled for transfer.' },
  { id: 106, location: 'Sports Complex — Football Ground', wasteType: 'Dry', description: 'Single-use plastic water bottles and beverage cans scattered along spectator bleachers.', status: 'Resolved', collectorId: 'C104', collectorName: 'Anil Yadav', submittedBy: 'Madhav Sharma (0827CS241139)', createdAt: '2026-11-14 17:30', resolvedAt: '2026-11-14 19:10', urgency: 'Normal', photo: '', remarks: '4 sacks of PET bottles collected. Sent to blue recycling bay.' },
  { id: 107, location: 'Girls Hostel — Block B Wing 3', wasteType: 'Hazard', description: 'Unwrapped sanitary waste found in general washroom bins. Bio-hazard risk.', status: 'Assigned', collectorId: 'C102', collectorName: 'Sunita Devi', submittedBy: 'Mohd Uves (0827CS241153)', createdAt: '2026-11-15 08:00', resolvedAt: null, urgency: 'Urgent', photo: '', remarks: 'Special sanitary incinerator transport assigned.' },
  { id: 108, location: 'Auditorium — Front Lawn', wasteType: 'Wet', description: 'Wet lawn trimmings, pruned hedge branches and damp leaves piling up after gardening.', status: 'Resolved', collectorId: 'C101', collectorName: 'Ramesh Kumar', submittedBy: 'Mayank Jaroliya (0827CS241147)', createdAt: '2026-11-13 10:10', resolvedAt: '2026-11-13 13:00', urgency: 'Normal', photo: '', remarks: 'Mulched and deposited into campus compost pit 3.' },
  { id: 109, location: 'Admin Block — Accounts Section', wasteType: 'Dry', description: 'Outdated audit paper sheets, discarded file jackets and cardboard folders.', status: 'Pending', collectorId: '', collectorName: 'Unassigned', submittedBy: 'Nikhil Joshi (0827CS241164)', createdAt: '2026-11-15 12:20', resolvedAt: null, urgency: 'Normal', photo: '', remarks: 'Scheduled for dry waste bulk pickup.' },
  { id: 110, location: 'Chemistry Lab — Room 108', wasteType: 'Hazard', description: 'Chipped chemical reagent test tubes and expired indicator bottles in open bin.', status: 'Assigned', collectorId: 'C101', collectorName: 'Ramesh Kumar', submittedBy: 'Madhav Sharma (0827CS241139)', createdAt: '2026-11-15 12:50', resolvedAt: null, urgency: 'High', photo: '', remarks: 'Protective gear equipped; safe neutralizer box deployed.' }
];

let activeSeedPromise = null;

async function runSeed(forceReset = false) {
  await connectDB();

  if (forceReset) {
    await Promise.all([
      User.deleteMany({}),
      Collector.deleteMany({}),
      Category.deleteMany({}),
      Complaint.deleteMany({}),
      Counter.deleteMany({})
    ]);
  }

  const userCount = await User.countDocuments();
  if (userCount === 0) {
    const userDocs = SEED_USERS.map((u) => ({
      username: u.username,
      passwordHash: hashPassword(u.password),
      role: u.role,
      name: u.name,
      roll: u.roll,
      phone: u.phone,
      email: u.email,
      avatar: u.avatar
    }));
    await User.insertMany(userDocs);
  }

  const collectorCount = await Collector.countDocuments();
  if (collectorCount === 0) {
    await Collector.insertMany(SEED_COLLECTORS);
  }

  const categoryCount = await Category.countDocuments();
  if (categoryCount === 0) {
    await Category.insertMany(SEED_CATEGORIES);
  }

  const complaintCount = await Complaint.countDocuments();
  if (complaintCount === 0) {
    await Complaint.insertMany(SEED_COMPLAINTS);
  }

  const maxComplaint = await Complaint.findOne().sort({ id: -1 }).select('id').lean();
  const maxId = maxComplaint ? maxComplaint.id : 100;
  await Counter.findByIdAndUpdate(
    'complaintId',
    { $max: { seq: maxId } },
    { upsert: true, new: true }
  );
}

async function seedIfEmpty(forceReset = false) {
  if (forceReset) {
    return runSeed(true);
  }
  if (!activeSeedPromise) {
    activeSeedPromise = runSeed(false).finally(() => {
      activeSeedPromise = null;
    });
  }
  return activeSeedPromise;
}

module.exports = { seedIfEmpty };
