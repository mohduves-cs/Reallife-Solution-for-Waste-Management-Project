const mongoose = require('mongoose');

const model = (name, def, opts) =>
  mongoose.models[name] || mongoose.model(name, new mongoose.Schema(def, opts));

const User = model('User', {
  username: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['resident', 'admin', 'collector'], default: 'resident' },
  name: { type: String, required: true, trim: true },
  roll: { type: String, default: '', trim: true },
  phone: { type: String, default: '', trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  avatar: { type: String, default: '' }
}, { timestamps: true });

const Collector = model('Collector', {
  id: { type: String, required: true, unique: true, trim: true },
  name: { type: String, required: true, trim: true },
  phone: { type: String, default: '' },
  area: { type: String, default: '' },
  status: { type: String, enum: ['Active', 'On Leave'], default: 'Active' },
  tasks: { type: Number, default: 0 },
  rating: { type: Number, default: 4.5 }
}, { timestamps: true });

const Category = model('Category', {
  id: { type: Number, required: true, unique: true },
  name: { type: String, required: true, trim: true },
  category: { type: String, enum: ['Wet', 'Dry', 'Hazard'], required: true },
  binColor: { type: String, enum: ['green', 'blue', 'red'], required: true },
  icon: { type: String, default: '📦' },
  disposalGuide: { type: String, required: true },
  recyclingTip: { type: String, required: true }
}, { timestamps: true });

const Complaint = model('Complaint', {
  id: { type: Number, required: true, unique: true, index: true },
  location: { type: String, required: true, trim: true },
  wasteType: { type: String, enum: ['Wet', 'Dry', 'Hazard'], required: true },
  description: { type: String, required: true, trim: true },
  status: { type: String, enum: ['Pending', 'Assigned', 'Resolved'], default: 'Pending' },
  collectorId: { type: String, default: '' },
  collectorName: { type: String, default: 'Unassigned' },
  submittedBy: { type: String, required: true },
  submittedByUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  createdAt: { type: String, required: true },
  resolvedAt: { type: String, default: null },
  urgency: { type: String, enum: ['Normal', 'High', 'Urgent'], default: 'Normal' },
  photo: { type: String, default: '' },
  remarks: { type: String, default: 'Complaint registered; pending admin assignment.' }
}, { timestamps: false });

const Counter = model('Counter', {
  _id: { type: String, required: true },
  seq: { type: Number, default: 100 }
});

module.exports = { User, Collector, Category, Complaint, Counter };
