import Notification from '../models/Notification.js';

/** GET /api/notifications - the signed-in person's own feed. */
export async function listNotifications(req, res) {
  const { limit = '20' } = req.query;
  const pageSize = Math.min(50, Math.max(1, Number(limit) || 20));

  const [rows, unread] = await Promise.all([
    Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(pageSize).lean(),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);

  res.json({
    success: true,
    data: rows.map((row) => ({
      id: row._id,
      title: row.title,
      message: row.message,
      type: row.type,
      link: row.link,
      read: row.read,
      createdAt: row.createdAt,
    })),
    unread,
  });
}

/** PATCH /api/notifications/:id/read */
export async function markRead(req, res) {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { read: true },
    { new: true }
  );

  if (!notification) {
    return res.status(404).json({ success: false, message: 'Notification not found' });
  }

  res.json({ success: true, data: { id: notification._id, read: true } });
}

/** PATCH /api/notifications/read-all */
export async function markAllRead(req, res) {
  const result = await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ success: true, data: { updated: result.modifiedCount } });
}
