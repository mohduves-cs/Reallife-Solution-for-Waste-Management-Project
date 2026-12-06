const express = require('express');
const cookieParser = require('cookie-parser');
const { connectDB } = require('../lib/db');
const { User, Collector, Category, Complaint, Counter } = require('../lib/models');
const {
  hashPassword, verifyPassword, signToken, setAuthCookie, clearAuthCookie,
  sanitizeUser, resolveUserFromRequest, requireAuth, requireRole
} = require('../lib/auth');
const { seedIfEmpty } = require('../lib/seed');

const app = express();
app.use(express.json({ limit: '4mb' }));
app.use(cookieParser());

const DB_INFO = { engine: 'MongoDB Atlas', database: 'swachh_acropolis', cluster: 'Cluster0 (AWS Mumbai)' };

function formatTimestamp(date = new Date()) {
  const m = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(date).map((p) => [p.type, p.value])
  );
  return `${m.year}-${m.month}-${m.day} ${m.hour === '24' ? '00' : m.hour}:${m.minute}`;
}

async function getDirectoryUsers(requestUser) {
  const isAdmin = requestUser?.role === 'admin';
  const docs = await User.find({}).select('username role name roll email phone avatar -_id').sort({ createdAt: 1 }).lean();
  return docs.map((u) => {
    const p = String(u.phone || '');
    return {
      username: u.username,
      name: u.name,
      role: u.role,
      roll: u.roll || '—',
      email: u.email,
      phone: !p ? '—' : isAdmin || p.length < 4 ? p : `${p.slice(0, 2)}••••${p.slice(-2)}`,
      avatar: u.avatar || ''
    };
  });
}

async function loadStatePayload(user) {
  const [users, collectors, categories, complaints] = await Promise.all([
    getDirectoryUsers(user),
    Collector.find({}).sort({ id: 1 }).lean(),
    Category.find({}).sort({ id: 1 }).lean(),
    Complaint.find({}).sort({ id: -1 }).lean()
  ]);
  return { user: user || null, users, collectors, categories, complaints, dbInfo: DB_INFO };
}

app.get('/api/health', async (req, res) => {
  try {
    await connectDB();
    res.json({ ok: true, database: 'mongodb', status: 'connected' });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.use('/api', async (req, res, next) => {
  try {
    await connectDB();
    await seedIfEmpty(false);
    next();
  } catch (err) {
    res.status(500).json({ error: 'Database unavailable. Verify MONGODB_URI is configured.', details: err.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const loginKey = String(req.body?.identifier || req.body?.username || '').trim().toLowerCase();
    const rawPassword = String(req.body?.password || '');
    if (!loginKey || !rawPassword) return res.status(400).json({ error: 'Username/email and password are required.' });

    const userDoc = await User.findOne({ $or: [{ username: loginKey }, { email: loginKey }] });
    if (!userDoc || !verifyPassword(rawPassword, userDoc.passwordHash)) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }
    setAuthCookie(res, signToken(userDoc));
    res.json({ user: sanitizeUser(userDoc) });
  } catch (err) {
    res.status(500).json({ error: 'Login failed.', details: err.message });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, name, roll, phone, email, password } = req.body || {};
    const cleanUsername = String(username || '').trim().toLowerCase();
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanPassword = String(password || '');

    if (!cleanUsername || !cleanName || !cleanEmail || !cleanPassword) {
      return res.status(400).json({ error: 'Name, username, email, and password are required.' });
    }
    if (!/^[a-z0-9._-]{3,24}$/.test(cleanUsername)) {
      return res.status(400).json({ error: 'Username must be 3–24 characters (letters, numbers, ., _, -).' });
    }
    if (cleanPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    if (await User.findOne({ $or: [{ username: cleanUsername }, { email: cleanEmail }] }).lean()) {
      return res.status(409).json({ error: 'Username or email is already registered.' });
    }

    const avatar = cleanName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('') || cleanUsername.slice(0, 2).toUpperCase();
    const userDoc = await User.create({
      username: cleanUsername,
      passwordHash: hashPassword(cleanPassword),
      role: 'resident',
      name: cleanName,
      roll: String(roll || '').trim(),
      phone: String(phone || '').trim(),
      email: cleanEmail,
      avatar
    });
    setAuthCookie(res, signToken(userDoc));
    res.status(201).json({ user: sanitizeUser(userDoc) });
  } catch (err) {
    res.status(500).json({ error: 'Registration failed.', details: err.message });
  }
});

app.post('/api/auth/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

app.get('/api/auth/me', async (req, res) => {
  res.json({ user: (await resolveUserFromRequest(req)) || null });
});

app.get('/api/bootstrap', async (req, res) => {
  try {
    res.json(await loadStatePayload(await resolveUserFromRequest(req)));
  } catch (err) {
    res.status(500).json({ error: 'Failed to load data.', details: err.message });
  }
});

app.get('/api/categories', async (req, res) => {
  try {
    res.json({ categories: await Category.find({}).sort({ id: 1 }).lean() });
  } catch {
    res.status(500).json({ error: 'Failed to load categories.' });
  }
});

app.get('/api/collectors', async (req, res) => {
  try {
    res.json({ collectors: await Collector.find({}).sort({ id: 1 }).lean() });
  } catch {
    res.status(500).json({ error: 'Failed to load collectors.' });
  }
});

app.get('/api/complaints', async (req, res) => {
  try {
    const { status, wasteType, search } = req.query;
    const query = {};
    if (status && status !== 'All') query.status = status;
    if (wasteType && wasteType !== 'All') query.wasteType = wasteType;

    let complaints = await Complaint.find(query).sort({ id: -1 }).lean();
    const term = String(search || '').trim().toLowerCase();
    if (term) {
      complaints = complaints.filter((c) => `${c.id} ${c.location} ${c.description} ${c.submittedBy}`.toLowerCase().includes(term));
    }
    res.json({ complaints });
  } catch {
    res.status(500).json({ error: 'Failed to fetch complaints.' });
  }
});

app.get('/api/complaints/:id', async (req, res) => {
  try {
    const numId = Number(req.params.id);
    if (!Number.isFinite(numId)) return res.status(400).json({ error: 'Invalid complaint ID.' });
    const complaint = await Complaint.findOne({ id: numId }).lean();
    if (!complaint) return res.status(404).json({ error: `Complaint #${numId} not found.` });
    res.json({ complaint });
  } catch {
    res.status(500).json({ error: 'Failed to fetch complaint.' });
  }
});

app.post('/api/complaints', requireAuth, async (req, res) => {
  try {
    const { location, wasteType, description, urgency, photo } = req.body || {};
    if (!String(location || '').trim()) return res.status(400).json({ error: 'Campus location is required.' });
    if (!['Wet', 'Dry', 'Hazard'].includes(wasteType)) return res.status(400).json({ error: 'Valid waste category (Wet, Dry, or Hazard) is required.' });
    if (!String(description || '').trim()) return res.status(400).json({ error: 'Description is required.' });

    const cleanPhoto = typeof photo === 'string' && photo.startsWith('data:image/') ? photo : '';
    if (cleanPhoto.length > 2_800_000) return res.status(413).json({ error: 'Attached photo is too large. Please use a smaller image.' });

    const counter = await Counter.findByIdAndUpdate('complaintId', { $inc: { seq: 1 } }, { new: true, upsert: true });
    const complaint = await Complaint.create({
      id: counter.seq,
      location: String(location).trim(),
      wasteType,
      description: String(description).trim(),
      status: 'Pending',
      collectorId: '',
      collectorName: 'Unassigned',
      submittedBy: `${req.user.name} (${req.user.roll || req.user.role})`,
      submittedByUserId: req.user.id,
      createdAt: formatTimestamp(),
      resolvedAt: null,
      urgency: ['Normal', 'High', 'Urgent'].includes(urgency) ? urgency : 'Normal',
      photo: cleanPhoto,
      remarks: 'Complaint registered; pending admin assignment.'
    });
    res.status(201).json({ complaint: complaint.toObject() });
  } catch (err) {
    res.status(500).json({ error: 'Failed to create complaint.', details: err.message });
  }
});

app.patch('/api/complaints/:id/assign', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    const numId = Number(req.params.id);
    if (!Number.isFinite(numId)) return res.status(400).json({ error: 'Invalid complaint ID.' });

    const collector = await Collector.findOne({ id: String(req.body?.collectorId || '').trim() });
    if (!collector) return res.status(404).json({ error: 'Selected collector not found.' });

    const complaint = await Complaint.findOneAndUpdate(
      { id: numId },
      {
        $set: {
          collectorId: collector.id,
          collectorName: collector.name,
          status: 'Assigned',
          remarks: String(req.body?.remarks || '').trim() || `Assigned to ${collector.name}. Target clearance within 2 hrs.`
        }
      },
      { new: true }
    ).lean();
    if (!complaint) return res.status(404).json({ error: `Complaint #${numId} not found.` });

    collector.tasks = (collector.tasks || 0) + 1;
    await collector.save();
    res.json({ complaint, collector: collector.toObject() });
  } catch (err) {
    res.status(500).json({ error: 'Failed to assign collector.', details: err.message });
  }
});

app.patch('/api/complaints/:id/resolve', requireAuth, requireRole('admin', 'collector'), async (req, res) => {
  try {
    const numId = Number(req.params.id);
    if (!Number.isFinite(numId)) return res.status(400).json({ error: 'Invalid complaint ID.' });

    const complaint = await Complaint.findOneAndUpdate(
      { id: numId },
      {
        $set: {
          status: 'Resolved',
          resolvedAt: formatTimestamp(),
          remarks: String(req.body?.remarks || '').trim() || 'Waste collected, segregated, and cleared.'
        }
      },
      { new: true }
    ).lean();
    if (!complaint) return res.status(404).json({ error: `Complaint #${numId} not found.` });

    res.json({ complaint });
  } catch (err) {
    res.status(500).json({ error: 'Failed to resolve complaint.', details: err.message });
  }
});

app.post('/api/reset', requireAuth, requireRole('admin'), async (req, res) => {
  try {
    await seedIfEmpty(true);
    res.json({ ok: true, ...(await loadStatePayload(req.user)) });
  } catch (err) {
    res.status(500).json({ error: 'Reset failed.', details: err.message });
  }
});

module.exports = app;
