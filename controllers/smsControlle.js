const axios = require('axios');
const MessageLog = require('../models/MessageLog');

const DLR_URL = process.env.RCS_DLR_URL;


exports.sendSMS = async (req, res) => {
  try {
    let { rcstype, msisdn, variables, templateid } = req.body;

    if (!req.user?.userId) {
      return res.status(401).json({ msg: 'Unauthorized' });
    }
    if (!rcstype || !templateid) {
      return res.status(400).json({ msg: 'rcstype, rcsid and templateid are required' });
    }

    if (typeof msisdn === 'string') {
      msisdn = msisdn.split(',').map(s => s.trim()).filter(Boolean);
    }
    if (!Array.isArray(msisdn) || msisdn.length === 0) {
      return res.status(400).json({ msg: 'msisdn must be a non-empty array or comma-separated string' });
    }

    const payload = {
      username: process.env.RCS_USERNAME,
      password: process.env.RCS_PASSWORD,
      rcstype,
      rcsid : process.env.RCS_ID,
      msisdn: msisdn.join(','), 
      variables,                 
      templateid
    };

    const { data: providerData, status: httpStatus } = await axios.post(
      'https://web.rcssms.in/rcsapi/jsonapi.jsp?apitype=1',
      payload,
      { timeout: 15000 }
    );

    let rows = [];
    if (Array.isArray(providerData?.data)) {
      rows = providerData.data;
    } else if (Array.isArray(providerData)) {
      rows = providerData;
    } else if (Array.isArray(providerData?.Data)) {
      rows = providerData.Data;
    } else if (Array.isArray(providerData?.results)) {
      rows = providerData.results;
    } else if (Array.isArray(providerData?.messages)) {
      rows = providerData.messages;
    } else if (providerData && (providerData.msgid || providerData.msisdn)) {
      rows = [providerData];
    }

    if (!Array.isArray(rows) || rows.length === 0) {
      return res.status(502).json({
        msg: 'Unexpected upstream response shape',
        upstream_http_status: httpStatus,
        upstream_payload_sample: providerData
      });
    }

    const logs = rows.map((entry, idx) => ({
      userId: req.user.userId,
      templateId: templateid,
      rcstype,
      msisdn: [entry.msisdn || msisdn[idx] || msisdn[0]],
      msgid: entry.msgid || entry.messageId || entry.id || null,
      status: entry.status || undefined
    }));

    await MessageLog.insertMany(logs);

    return res.json({
      status: 'Sent',
      upstream_http_status: httpStatus,
      count: logs.length,
      logs
    });
  } catch (err) {
    const upstream = err?.response
      ? { status: err.response.status, data: err.response.data }
      : undefined;

    console.error('sendSMS failed:', err.message, upstream ? '(upstream error present)' : '');
    return res.status(500).json({
      msg: 'Failed to send SMS',
      error: err.message,
      ...(upstream && { upstream })
    });
  }
};

function extractLatestDlrForMsgId(text, msgid) {
  if (!text) return null;
  const lines = String(text).split(/\r?\n/).filter(Boolean);

  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i];
    if (!line.includes(`"msgid":"${msgid}"`)) continue;
    const jsonStart = line.indexOf('{');
    const jsonEnd = line.lastIndexOf('}');
    if (jsonStart === -1 || jsonEnd === -1 || jsonEnd <= jsonStart) continue;

    const jsonStr = line.slice(jsonStart, jsonEnd + 1);
    try {
      const obj = JSON.parse(jsonStr);
      const tsStr = line.slice(0, 19);
      const when = new Date(tsStr.replace(' ', 'T') + 'Z'); 
      return { when, obj, rawLine: line };
    } catch {
    }
  }
  return null;
}

exports.dlrCallback = async (req, res) => {
  try {
    const { msgid, msisdn, status: bodyStatus } = req.body || {};
    if (!msgid) {
      return res.status(400).json({ msg: 'msgid is required' });
    }
    const { data: logText, status: httpStatus } = await axios.get(DLR_URL, {
      timeout: 15000,
      responseType: 'text',
      headers: { Range: 'bytes=-1048576' } 
    });

    const latest = extractLatestDlrForMsgId(logText, msgid);

    let latestStatus = 'UNKNOWN';
    let providerSample = undefined;

    if (latest?.obj) {
      const { event, dlrdesc, sevent } = latest.obj;
      latestStatus = (event || dlrdesc || sevent || 'UNKNOWN').toString();
      providerSample = latest.obj;
    } else if (bodyStatus) {
      latestStatus = bodyStatus.toString();
    } else {
      return res.status(404).json({
        msg: 'DLR not found for msgid in provider log',
        upstream_http_status: httpStatus
      });
    }

    const update = { status: latestStatus };
    if (msisdn) update.msisdn = [msisdn];

    const updated = await MessageLog.findOneAndUpdate(
      { msgid },
      { $set: update },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ msg: 'MessageLog not found for msgid', msgid, status: latestStatus, providerSample });
    }

    return res.status(200).json({
      msg: 'DLR updated',
      msgid,
      status: latestStatus,
      providerSample,              
      upstream_http_status: httpStatus,
      updated
    });
  } catch (err) {
    const upstream = err?.response ? { status: err.response.status, data: err.response.data } : undefined;
    console.error('dlrCallback failed:', err.message, upstream ? '(upstream error present)' : '');
    return res.status(500).json({
      msg: 'DLR update failed',
      error: err.message,
      ...(upstream && { upstream })
    });
  }
};
