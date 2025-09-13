
const mongoose = require('mongoose');
const MessageLog = require('../models/MessageLog');

exports.getReports = async (req, res) => {
  try {
    const {
      userId: queryUserId,     // optional; admins/resellers can fetch others
      status,                  // optional: e.g. DELIVERED, FAILED, PENDING
      rcstype,                 // optional: BASIC | RICH | RICHCASOUREL
      templateId,              // optional
      msisdn,                  // optional: "9198...,9112..." or single number
      from,                    // optional ISO/date string
      to,                      // optional ISO/date string
      page = 1,                // pagination
      limit = 20,              // pagination
      sort = '-createdAt'      // e.g. "-createdAt" or "createdAt"
    } = req.query;


    const requester = req.user; 
    let effectiveUserId = requester.userId;

    const canViewOthers =
      Array.isArray(requester.roles) &&
      (requester.roles.includes('admin') || requester.roles.includes('reseller'));

    if (queryUserId && canViewOthers) {
      effectiveUserId = queryUserId;
    }

    if (!mongoose.Types.ObjectId.isValid(effectiveUserId)) {
      return res.status(400).json({ msg: 'Invalid userId' });
    }

    // Build filter
    const filter = { userId: effectiveUserId };

    if (status) filter.status = status;
    if (rcstype) filter.rcstype = rcstype;
    if (templateId) filter.templateId = templateId;

    if (msisdn) {
      const values = msisdn.split(',').map(s => s.trim()).filter(Boolean);
      filter.msisdn = values.length > 1 ? { $in: values } : values[0];
    }

    if (from || to) {
      filter.createdAt = {};
      if (from) filter.createdAt.$gte = new Date(from);
      if (to) filter.createdAt.$lte = new Date(to);
    }

    const pg = Math.max(parseInt(page, 10) || 1, 1);
    const lim = Math.min(Math.max(parseInt(limit, 10) || 20, 1), 100);
    const skip = (pg - 1) * lim;

    const [items, total] = await Promise.all([
      MessageLog.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(lim)
        .select('-__v')     
        .lean(),
      MessageLog.countDocuments(filter),
    ]);

    return res.json({
      page: pg,
      limit: lim,
      total,
      totalPages: Math.ceil(total / lim),
      count: items.length,
      userId: effectiveUserId,
      filters: { status, rcstype, templateId, msisdn, from, to },
      data: items,
    });
  } catch (err) {
    console.error('getReports failed:', err.message);
    return res.status(500).json({ msg: 'Failed to fetch reports', error: err.message });
  }
};
