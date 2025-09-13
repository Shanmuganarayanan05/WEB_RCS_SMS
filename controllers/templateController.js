const axios = require('axios');
const Template = require('../models/Template');

exports.createTemplate = async (req, res) => {
  const {
    rcstype,
    cname,
    description,
    media_url,
    mediaheight,
    cardorientation,
    title,
    reply,
    action,
    cards,
  } = req.body;

  const username = process.env.RCS_USERNAME;
  const password = process.env.RCS_PASSWORD;
  const rcsid = process.env.RCS_ID;

  try {
    if (!req.user?.userId) {
      return res.status(401).json({ msg: 'Unauthorized' });
    }
    if (!username || !password || !rcsid) {
      return res.status(400).json({ msg: 'Missing RCS credentials or RCS ID' });
    }
    if (!rcstype) {
      return res.status(400).json({ msg: 'rcstype is required' });
    }
    if (!['BASIC', 'RICH', 'RICHCASOUREL'].includes(rcstype)) {
      return res.status(400).json({ msg: 'Invalid rcstype value' });
    }
    if (!cname) {
      return res.status(400).json({ msg: 'cname is required' });
    }

    let apiBody;
    if (rcstype === 'BASIC') {
      apiBody = {
        username,
        password,
        rcstype,
        rcsid,
        cname,
        description
      };
    } else if (rcstype === 'RICH') {
      apiBody = {
        username,
        password,
        rcstype,
        rcsid,
        cname,
        media_url,
        mediaheight,
        cardorientation,
        title,
        description,
        reply,
        ...(action && { action })
      };
    } else if (rcstype === 'RICHCASOUREL') {
      apiBody = {
        username,
        password,
        rcstype,
        rcsid,
        cname,
        cards: Array.isArray(cards)
          ? cards.map(card => ({
              media_url: card.media_url,
              card_width: card.card_width,
              card_height: card.card_height,
              title: card.title,
              description: card.description,
              reply: card.reply || [],
              ...(card.action && { action: card.action })
            }))
          : []
      };
    }

    const safeRequest = { ...apiBody };
    delete safeRequest.username;
    delete safeRequest.password;

    // Call upstream API
    const apiResponse = await axios.post(
      'https://web.rcssms.in/rcsapi/rcscreatetemplate.jsp',
      apiBody,
      { timeout: 15000 }
    );

    const {
      status: upstreamStatus,
      template_type,
      templateid,
      type: upstreamType
    } = apiResponse.data || {};

    if (!upstreamStatus || !template_type || !templateid || !upstreamType) {
      return res.status(400).json({
        msg: 'Invalid API response',
        response: apiResponse.data
      });
    }

    const template = await Template.create({
      userId: req.user.userId,
      rcstype,
      templateid,
      cname,
      description,
      rawPayload: {
        request: safeRequest,
        response: apiResponse.data
      }
    });

    return res.status(201).json({
      msg: 'Template created successfully',
      upstream: {
        status: upstreamStatus,          
        type: upstreamType,              
        template_type,                   
        http_status: apiResponse.status  
      },
      template: {
        _id: template._id,
        userId: template.userId,
        rcstype: template.rcstype,
        templateid: template.templateid,
        cname: template.cname,
        description: template.description,
        createdAt: template.createdAt,
        updatedAt: template.updatedAt
      }
    });
  } catch (err) {
    const upstream = err?.response
      ? {
          status: err.response.status,
          data: err.response.data
        }
      : undefined;

    console.error('Template creation failed:', err.message, upstream ? '(upstream error present)' : '');
    return res.status(500).json({
      msg: 'Error creating template',
      error: err.message,
      ...(upstream && { upstream })
    });
  }
};

exports.getUserTemplates = async (req, res) => {
  try {
    if (!req.user?.userId) {
      return res.status(401).json({ msg: 'Unauthorized' });
    }

    const templates = await Template.find({ userId: req.user.userId })
      .sort({ createdAt: -1 });

    const payload = templates.map(t => ({
      _id: t._id,
      userId: t.userId,
      rcstype: t.rcstype,
      templateid: t.templateid,
      cname: t.cname,
      description: t.description,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt
    }));

    return res.json(payload);
  } catch (err) {
    console.error('Failed to fetch templates:', err.message);
    return res.status(500).json({ msg: 'Failed to fetch templates', error: err.message });
  }
};
