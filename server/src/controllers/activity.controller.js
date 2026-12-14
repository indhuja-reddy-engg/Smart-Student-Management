import Activity from '../models/Activity.js';

const types = ['enrollment', 'attendance', 'results', 'course', 'system'];

/** Administrative activity log with a type filter and pagination. */
export async function listActivity(req, res) {
  const { type = '', page = '1', limit = '12' } = req.query;

  const pageNumber = Math.max(1, Number(page) || 1);
  const pageSize = Math.min(50, Math.max(1, Number(limit) || 12));

  const filter = types.includes(type) ? { type } : {};

  const [rows, total] = await Promise.all([
    Activity.find(filter)
      .sort({ createdAt: -1 })
      .skip((pageNumber - 1) * pageSize)
      .limit(pageSize)
      .lean(),
    Activity.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: rows.map((row) => ({
      id: row._id,
      actor: row.actor,
      action: row.action,
      target: row.target,
      type: row.type,
      createdAt: row.createdAt,
    })),
    pagination: {
      page: pageNumber,
      limit: pageSize,
      total,
      pages: Math.max(1, Math.ceil(total / pageSize)),
    },
  });
}
