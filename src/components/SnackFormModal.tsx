import { motion } from 'framer-motion';
import {
  FileText,
  ImagePlus,
  ListChecks,
  MessageSquareText,
  Plus,
  Save,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { fileToCompressedDataUrl, triggerHaptic } from '../lib/feedback';
import type { Snack, SnackInput } from '../types';
import { SnackAvatar } from './SnackAvatar';

interface SnackFormModalProps {
  isOpen: boolean;
  editingSnack?: Snack | null;
  existingTags?: string[];
  onClose: () => void;
  onSave: (input: SnackInput, isEdit: boolean) => Promise<void>;
}

const SUGGESTED_EMOJIS = ['🍪', '🍜', '🥔', '🍫', '🧃', '🥨', '🍿', '🥤', '🥜', '🍩'];
const QUICK_TAGS = ['Sweet', 'Savory', 'Beverage', 'Hot Meal', 'Chips', 'Biscuits', 'Halal', 'Vegetarian'];

export function SnackFormModal({
  isOpen,
  editingSnack,
  existingTags = [],
  onClose,
  onSave,
}: SnackFormModalProps) {
  const isEdit = Boolean(editingSnack);

  const [name, setName] = useState(() => editingSnack?.name ?? '');
  const [slug, setSlug] = useState(() => editingSnack?.id ?? '');
  const [slugTouched, setSlugTouched] = useState(() => Boolean(editingSnack));
  const [emoji, setEmoji] = useState(() => editingSnack?.emoji || '🍪');
  const [imageUrl, setImageUrl] = useState(() => editingSnack?.image_url || '');
  const [stockCount, setStockCount] = useState(() =>
    editingSnack ? String(editingSnack.stock_count) : '10'
  );
  const [lowThreshold, setLowThreshold] = useState(() =>
    editingSnack ? String(editingSnack.low_stock_threshold) : '3'
  );
  const [highThreshold, setHighThreshold] = useState(() =>
    editingSnack ? String(editingSnack.high_stock_threshold) : '8'
  );
  const [tags, setTags] = useState<string[]>(() => editingSnack?.tags ?? []);
  const [tagDraft, setTagDraft] = useState('');
  const [nutritionFacts, setNutritionFacts] = useState(
    () => editingSnack?.nutrition_facts || ''
  );
  const [nutritionImageUrl, setNutritionImageUrl] = useState(
    () => editingSnack?.nutrition_image_url || ''
  );
  const [ingredients, setIngredients] = useState(() => editingSnack?.ingredients || '');
  const [remarks, setRemarks] = useState(() => editingSnack?.remarks || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const autoSlug = (val: string) =>
    val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  const handleNameChange = (val: string) => {
    setName(val);
    if (!isEdit && !slugTouched) {
      setSlug(autoSlug(val));
    }
  };

  const handleImageUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    target: 'snack' | 'nutrition'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file, target === 'snack' ? 512 : 900, 0.84);
      if (target === 'snack') {
        setImageUrl(dataUrl);
      } else {
        setNutritionImageUrl(dataUrl);
      }
      triggerHaptic(18);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process uploaded image.');
    } finally {
      e.target.value = '';
    }
  };

  const addTag = (raw: string) => {
    const cleaned = raw.trim();
    if (!cleaned) return;
    if (!tags.some((t) => t.toLowerCase() === cleaned.toLowerCase())) {
      setTags((prev) => [...prev, cleaned]);
    }
    setTagDraft('');
  };

  const removeTag = (tagToRemove: string) => {
    setTags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const suggestedTags = Array.from(new Set([...QUICK_TAGS, ...existingTags])).filter(
    (t) => !tags.some((selected) => selected.toLowerCase() === t.toLowerCase())
  );

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Snack name is required.');
      return;
    }
    const finalSlug = slug.trim() || autoSlug(name);
    if (!finalSlug) {
      setError('Valid NFC tag slug is required.');
      return;
    }

    const parsedLow = Math.max(0, Number.parseInt(lowThreshold, 10) || 0);
    const parsedHigh = Math.max(0, Number.parseInt(highThreshold, 10) || 0);
    if (parsedHigh <= parsedLow) {
      setError('High stock threshold must be greater than Low stock threshold.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onSave(
        {
          id: finalSlug,
          name: name.trim(),
          emoji: emoji.trim() || '🍿',
          image_url: imageUrl.trim() || null,
          stock_count: Math.max(0, Number.parseInt(stockCount, 10) || 0),
          low_stock_threshold: parsedLow,
          high_stock_threshold: parsedHigh,
          tags,
          nutrition_facts: nutritionFacts.trim() || null,
          nutrition_image_url: nutritionImageUrl.trim() || null,
          ingredients: ingredients.trim() || null,
          remarks: remarks.trim() || null,
        },
        isEdit
      );
      triggerHaptic([30, 25, 40]);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save snack');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4">
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="w-full max-w-lg max-h-[92dvh] flex flex-col rounded-3xl glass-card-elevated shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <h2 className="text-lg font-bold text-white">
            {isEdit ? `Edit ${editingSnack?.name}` : 'Add New Snack'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full bg-zinc-800/80 flex items-center justify-center text-zinc-400 hover:text-white transition cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Snack Icon & Image Upload */}
          <div className="rounded-2xl bg-zinc-950/60 border border-white/8 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Snack Icon &amp; Image
              </span>
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="h-3 w-3" />
                  Remove image
                </button>
              )}
            </div>

            <div className="flex items-center gap-3.5">
              <SnackAvatar
                snack={{
                  name: name || 'Snack',
                  emoji,
                  image_url: imageUrl || null,
                }}
                size="lg"
              />
              <div className="flex-1 space-y-2">
                <label className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/15 px-3.5 py-2.5 text-xs font-semibold text-zinc-200 transition cursor-pointer">
                  <Upload className="h-3.5 w-3.5 text-emerald-400" />
                  Upload Snack Icon Image
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleImageUpload(e, 'snack')}
                    className="hidden"
                  />
                </label>
                <input
                  type="url"
                  placeholder="Or paste image URL (https://...)"
                  value={imageUrl.startsWith('data:') ? '' : imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="w-full rounded-xl bg-zinc-950/90 border border-white/10 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-zinc-500 mb-1.5">
                Fallback Emoji Icon
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={4}
                  value={emoji}
                  onChange={(e) => setEmoji(e.target.value)}
                  className="w-14 text-center rounded-xl bg-zinc-950/90 border border-white/10 px-2 py-1.5 text-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                />
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_EMOJIS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setEmoji(item)}
                      className={`h-8 w-8 rounded-lg text-base flex items-center justify-center transition cursor-pointer ${
                        emoji === item
                          ? 'bg-emerald-500/20 border border-emerald-500/50'
                          : 'bg-zinc-900 border border-white/5 hover:bg-zinc-800'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Core Identity */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">Snack Name</label>
              <input
                type="text"
                required
                placeholder="e.g. KitKat Chunky"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                className="w-full rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1.5">
                NFC Tag ID <span className="text-zinc-600">(/tap?snack=...)</span>
              </label>
              <input
                type="text"
                required
                disabled={isEdit}
                placeholder="kitkat-chunky"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, '-'));
                }}
                className="w-full rounded-xl bg-zinc-950/90 border border-white/10 px-3.5 py-2.5 text-sm font-mono text-emerald-300 placeholder:text-zinc-600 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              />
            </div>
          </div>

          {/* Stock Quantity & Thresholds (Low / Enough / High) */}
          <div className="rounded-2xl bg-zinc-950/60 border border-white/8 p-4 space-y-3">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Stock Quantity &amp; Levels
              </span>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                &le; Low = Low Stock &bull; Between Low &amp; High = Enough Stock &bull; &ge; High = High Stock
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-zinc-400 mb-1">
                  Current Stock
                </label>
                <input
                  type="number"
                  min={0}
                  value={stockCount}
                  onChange={(e) => setStockCount(e.target.value)}
                  className="w-full rounded-xl bg-zinc-950 border border-white/10 px-3 py-2 text-sm font-mono text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-amber-300 mb-1">
                  Low Stock (&le;)
                </label>
                <input
                  type="number"
                  min={0}
                  value={lowThreshold}
                  onChange={(e) => setLowThreshold(e.target.value)}
                  className="w-full rounded-xl bg-zinc-950 border border-amber-500/30 px-3 py-2 text-sm font-mono text-amber-200 focus:outline-none focus:ring-2 focus:ring-amber-500/50"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-emerald-300 mb-1">
                  High Stock (&ge;)
                </label>
                <input
                  type="number"
                  min={1}
                  value={highThreshold}
                  onChange={(e) => setHighThreshold(e.target.value)}
                  className="w-full rounded-xl bg-zinc-950 border border-emerald-500/30 px-3 py-2 text-sm font-mono text-emerald-200 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
                />
              </div>
            </div>
          </div>

          {/* Custom Category Tags */}
          <div className="rounded-2xl bg-zinc-950/60 border border-white/8 p-4 space-y-3">
            <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
              <Tag className="h-3.5 w-3.5 text-emerald-400" />
              Custom Tags / Categories
            </label>

            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Type a custom tag (e.g. Spicy, Vegan)..."
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag(tagDraft);
                  }
                }}
                className="flex-1 rounded-xl bg-zinc-950 border border-white/10 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              />
              <button
                type="button"
                onClick={() => addTag(tagDraft)}
                className="rounded-xl bg-zinc-800 hover:bg-zinc-700 px-3 py-2 text-xs font-semibold text-white transition cursor-pointer"
              >
                Add
              </button>
            </div>

            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 px-2.5 py-1 text-xs font-semibold text-emerald-300"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      className="hover:text-white cursor-pointer"
                      aria-label={`Remove ${tag}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {suggestedTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {suggestedTags.slice(0, 8).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => addTag(tag)}
                    className="rounded-full bg-zinc-900 hover:bg-zinc-800 border border-white/10 px-2.5 py-0.5 text-[11px] text-zinc-400 hover:text-zinc-200 transition cursor-pointer"
                  >
                    + {tag}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Product Info: Nutrition Facts, Ingredients, Remarks */}
          <div className="rounded-2xl bg-zinc-950/60 border border-white/8 p-4 space-y-3.5">
            <span className="block text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Product Info (Nutrition, Ingredients &amp; Remarks)
            </span>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300 mb-1.5">
                <FileText className="h-3.5 w-3.5 text-sky-400" />
                Nutrition Facts
              </label>
              <textarea
                rows={2}
                placeholder="e.g. Serving: 34g | Calories: 160 kcal | Sugar: 14g | Fat: 7g"
                value={nutritionFacts}
                onChange={(e) => setNutritionFacts(e.target.value)}
                className="w-full rounded-xl bg-zinc-950 border border-white/10 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              />

              <div className="mt-2 flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-white/10 px-3 py-1.5 text-[11px] font-semibold text-zinc-200 transition cursor-pointer">
                  <ImagePlus className="h-3.5 w-3.5 text-sky-400" />
                  {nutritionImageUrl ? 'Replace Nutrition Label Photo' : 'Upload Nutrition Label Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleImageUpload(e, 'nutrition')}
                    className="hidden"
                  />
                </label>
                {nutritionImageUrl && (
                  <button
                    type="button"
                    onClick={() => setNutritionImageUrl('')}
                    className="text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer"
                  >
                    Remove photo
                  </button>
                )}
              </div>

              {nutritionImageUrl && (
                <img
                  src={nutritionImageUrl}
                  alt="Nutrition facts label preview"
                  className="mt-2 max-h-36 rounded-xl border border-white/10 object-contain bg-zinc-900"
                />
              )}
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300 mb-1.5">
                <ListChecks className="h-3.5 w-3.5 text-amber-400" />
                Ingredient List
              </label>
              <textarea
                rows={2}
                placeholder="e.g. Wheat flour, sugar, vegetable oil, cocoa powder..."
                value={ingredients}
                onChange={(e) => setIngredients(e.target.value)}
                className="w-full rounded-xl bg-zinc-950 border border-white/10 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-medium text-zinc-300 mb-1.5">
                <MessageSquareText className="h-3.5 w-3.5 text-emerald-400" />
                Remarks / Allergen Notes
              </label>
              <textarea
                rows={2}
                placeholder="e.g. Contains peanuts & dairy. Halal certified."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                className="w-full rounded-xl bg-zinc-950 border border-white/10 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
              />
            </div>
          </div>

          {error && <p className="text-xs font-medium text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-zinc-950 font-bold text-sm py-3.5 flex items-center justify-center gap-2 transition cursor-pointer"
          >
            {isEdit ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {submitting
              ? isEdit
                ? 'Saving Changes...'
                : 'Creating Snack...'
              : isEdit
                ? 'Save Snack Updates'
                : 'Create Snack & Generate NFC URL'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}
