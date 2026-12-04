/**
 * Applies a consistent JSON transform converting MongoDB `_id` to string `id` and omitting `__v`.
 */
export function applyStandardJsonTransform(schema, extraHiddenFields = []) {
  const hidden = new Set(['_id', '__v', ...extraHiddenFields]);
  const transform = (_doc, ret) => {
    if (ret._id !== undefined) {
      ret.id = String(ret._id);
    }
    for (const key of hidden) {
      delete ret[key];
    }
    return ret;
  };

  schema.set('toJSON', { virtuals: true, transform });
  schema.set('toObject', { virtuals: true, transform });
}
