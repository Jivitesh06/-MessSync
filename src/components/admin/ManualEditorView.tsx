import React, { useState, useEffect } from 'react';
import { WeekMenu, Dish, DishAlternativeOption, MenuItemType } from '@/types/menu';
import {
  Plus,
  Trash2,
  Copy,
  Clock,
  Save,
  Send,
  Check,
  AlertCircle,
  Repeat,
  Eye,
  Edit3,
  CheckCircle2,
  X,
} from 'lucide-react';
import { formatFriendlyDate, getTodayIST } from '@/utils/dateUtils';
import {
  formatAlternativeGroupName,
  inferIsVegetarianFromName,
  resolveDishStructure,
} from '@/utils/menuItemUtils';
import { MealDishesGrid } from '@/components/student/DishChip';

interface ManualEditorViewProps {
  initialMenu: WeekMenu;
  onPublish: (updatedMenu: WeekMenu, summary: string) => Promise<void>;
  onPublishRecurring?: (updatedMenu: WeekMenu, summary: string) => Promise<void>;
  onSaveDraft: (menu: WeekMenu) => Promise<void>;
}

export const ManualEditorView: React.FC<ManualEditorViewProps> = ({
  initialMenu,
  onPublish,
  onPublishRecurring,
  onSaveDraft,
}) => {
  const [menu, setMenu] = useState<WeekMenu>(initialMenu);
  const availableDates = Object.keys(menu.days).sort();
  const [selectedDate, setSelectedDate] = useState<string>(availableDates[0] || '');
  const [selectedSlot, setSelectedSlot] = useState<string>('lunch');
  const [previewMode, setPreviewMode] = useState<boolean>(false);

  // Add item form state
  const [newItemType, setNewItemType] = useState<MenuItemType>('regular');
  const [newDishName, setNewDishName] = useState<string>('');
  const [newAltOptionB, setNewAltOptionB] = useState<string>('');
  const [newServingCondition, setNewServingCondition] = useState<string>('');
  const [newDishCategory, setNewDishCategory] = useState<Dish['category']>('Main');

  const [copyTargetDate, setCopyTargetDate] = useState<string>(availableDates[1] || '');
  const [showCopyModal, setShowCopyModal] = useState<boolean>(false);
  const [isPublishing, setIsPublishing] = useState<boolean>(false);
  const [successNote, setSuccessNote] = useState<string | null>(null);
  const [errorNote, setErrorNote] = useState<string | null>(null);

  const todayStr = getTodayIST();

  useEffect(() => {
    setMenu(initialMenu);
  }, [initialMenu.id]);

  const currentMeals = menu.days[selectedDate] || [];
  const currentMeal = currentMeals.find((m) => m.slotId === selectedSlot) || currentMeals[0];

  const mutateCurrentMeal = (fn: (meal: WeekMenu['days'][string][number]) => void) => {
    if (!currentMeal) return;
    const updated: WeekMenu = JSON.parse(JSON.stringify(menu));
    const meal = updated.days[selectedDate]?.find((m) => m.id === currentMeal.id);
    if (meal) fn(meal);
    setMenu(updated);
  };

  const handleTimingChange = (start: string, end: string) => {
    mutateCurrentMeal((meal) => {
      meal.startTime = start;
      meal.endTime = end;
    });
  };

  const handleAddDish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDishName.trim() || !currentMeal) return;

    mutateCurrentMeal((meal) => {
      const ts = Date.now();
      const baseId = `${meal.id}-m-${ts}`;

      if (newItemType === 'alternative') {
        const optA = newDishName.trim();
        const optB = newAltOptionB.trim();
        const opts: DishAlternativeOption[] = [
          {
            id: `${baseId}-opt-1`,
            name: optA,
            isVegetarian: inferIsVegetarianFromName(optA),
          },
          ...(optB
            ? [
                {
                  id: `${baseId}-opt-2`,
                  name: optB,
                  isVegetarian: inferIsVegetarianFromName(optB),
                },
              ]
            : []),
        ];
        if (opts.length < 2) {
          setErrorNote('Please enter both alternative options (Dish A and Dish B).');
          return;
        }
        meal.dishes.push({
          id: baseId,
          name: formatAlternativeGroupName(opts),
          itemType: 'alternative',
          alternativeGroup: `${meal.id}-alt-${ts}`,
          options: opts,
          servingCondition:
            newServingCondition.trim() || 'Alternate weeks · Subject to availability',
          category: newDishCategory,
          isVegetarian: opts.every((o) => o.isVegetarian),
          isAlternative: true,
        });
      } else if (newItemType === 'special_frequency') {
        const name = newDishName.trim();
        meal.dishes.push({
          id: baseId,
          name,
          itemType: 'special_frequency',
          servingCondition: newServingCondition.trim() || 'Once a month',
          category: newDishCategory,
          isVegetarian: inferIsVegetarianFromName(name),
          isSpecial: true,
        });
      } else {
        const name = newDishName.trim();
        meal.dishes.push({
          id: baseId,
          name,
          itemType: 'regular',
          category: newDishCategory,
          isVegetarian: inferIsVegetarianFromName(name),
        });
      }
    });

    if (newItemType !== 'alternative' || newAltOptionB.trim()) {
      setErrorNote(null);
      setNewDishName('');
      setNewAltOptionB('');
      setNewServingCondition('');
    }
  };

  const handleDeleteDish = (dishId: string) => {
    mutateCurrentMeal((meal) => {
      meal.dishes = meal.dishes.filter((d) => d.id !== dishId);
    });
  };

  const handleConfirmAlternative = (dishId: string, optionId: string | undefined) => {
    mutateCurrentMeal((meal) => {
      const dish = meal.dishes.find((d) => d.id === dishId);
      if (!dish) return;
      const resolved = resolveDishStructure(dish);
      dish.itemType = 'alternative';
      dish.alternativeGroup = resolved.alternativeGroup;
      dish.options = resolved.options;
      dish.isAlternative = true;
      if (optionId) {
        const match = resolved.options.find((o) => o.id === optionId);
        dish.confirmedOptionId = optionId;
        dish.confirmedDishName = match?.name;
      } else {
        delete dish.confirmedOptionId;
        delete dish.confirmedDishName;
      }
    });
  };

  const handleAddOptionToGroup = (dishId: string) => {
    mutateCurrentMeal((meal) => {
      const dish = meal.dishes.find((d) => d.id === dishId);
      if (!dish) return;
      const resolved = resolveDishStructure(dish);
      const nextIdx = resolved.options.length + 1;
      const nextOpts: DishAlternativeOption[] = [
        ...resolved.options,
        {
          id: `${dish.id}-opt-${Date.now()}`,
          name: `Option ${nextIdx}`,
          isVegetarian: true,
        },
      ];
      dish.itemType = 'alternative';
      dish.alternativeGroup = resolved.alternativeGroup;
      dish.options = nextOpts;
      dish.name = formatAlternativeGroupName(nextOpts);
      dish.isAlternative = true;
    });
  };

  const handleUpdateOption = (
    dishId: string,
    optionId: string,
    patch: Partial<DishAlternativeOption>
  ) => {
    mutateCurrentMeal((meal) => {
      const dish = meal.dishes.find((d) => d.id === dishId);
      if (!dish) return;
      const resolved = resolveDishStructure(dish);
      const nextOpts = resolved.options.map((opt) =>
        opt.id === optionId ? { ...opt, ...patch } : opt
      );
      dish.itemType = 'alternative';
      dish.alternativeGroup = resolved.alternativeGroup;
      dish.options = nextOpts;
      dish.name = formatAlternativeGroupName(nextOpts);
      dish.isVegetarian = nextOpts.every((o) => o.isVegetarian);
      dish.isAlternative = true;
      if (dish.confirmedOptionId === optionId && patch.name) {
        dish.confirmedDishName = patch.name;
      }
    });
  };

  const handleRemoveOptionFromGroup = (dishId: string, optionId: string) => {
    mutateCurrentMeal((meal) => {
      const dish = meal.dishes.find((d) => d.id === dishId);
      if (!dish) return;
      const resolved = resolveDishStructure(dish);
      const nextOpts = resolved.options.filter((o) => o.id !== optionId);
      if (dish.confirmedOptionId === optionId) {
        delete dish.confirmedOptionId;
        delete dish.confirmedDishName;
      }
      if (nextOpts.length <= 1) {
        const single = nextOpts[0];
        if (!single) {
          meal.dishes = meal.dishes.filter((d) => d.id !== dishId);
          return;
        }
        dish.name = single.name;
        dish.itemType = single.servingCondition ? 'special_frequency' : 'regular';
        dish.isVegetarian = single.isVegetarian;
        dish.isAlternative = false;
        dish.servingCondition = single.servingCondition;
        delete dish.options;
        delete dish.alternativeGroup;
      } else {
        dish.options = nextOpts;
        dish.name = formatAlternativeGroupName(nextOpts);
        dish.isVegetarian = nextOpts.every((o) => o.isVegetarian);
      }
    });
  };

  const handleCopyMeal = () => {
    if (!currentMeal || !copyTargetDate) return;
    const updated: WeekMenu = JSON.parse(JSON.stringify(menu));
    const targetMeals = updated.days[copyTargetDate];
    if (targetMeals) {
      const existingInTarget = targetMeals.find((m) => m.slotId === currentMeal.slotId);
      if (existingInTarget) {
        existingInTarget.dishes = JSON.parse(JSON.stringify(currentMeal.dishes)).map((d: Dish) => {
          delete d.confirmedOptionId;
          delete d.confirmedDishName;
          return d;
        });
        existingInTarget.startTime = currentMeal.startTime;
        existingInTarget.endTime = currentMeal.endTime;
      }
    }
    setMenu(updated);
    setShowCopyModal(false);
    setSuccessNote(`Copied ${currentMeal.name} to ${formatFriendlyDate(copyTargetDate)}.`);
    setTimeout(() => setSuccessNote(null), 3000);
  };

  const handleSaveDraftClick = async () => {
    setErrorNote(null);
    try {
      await onSaveDraft(menu);
      setSuccessNote('Saved as draft in Firestore.');
      setTimeout(() => setSuccessNote(null), 2500);
    } catch (err: any) {
      setErrorNote(err?.message || 'Failed to save draft.');
    }
  };

  const handlePublishOverride = async () => {
    setIsPublishing(true);
    setErrorNote(null);
    try {
      await onPublish(menu, `Date-specific week override / confirmed alternatives for ${menu.label}`);
      setSuccessNote('Published week override! Connected students updated.');
      setTimeout(() => setSuccessNote(null), 3000);
    } catch (err: any) {
      setErrorNote(err?.message || 'Failed to publish menu override.');
    } finally {
      setIsPublishing(false);
    }
  };

  const handlePublishRecurringClick = async () => {
    if (!onPublishRecurring) return;
    setIsPublishing(true);
    setErrorNote(null);
    try {
      await onPublishRecurring(menu, 'Updated recurring weekly mess menu template (confirmations stripped)');
      setSuccessNote('Published recurring weekly template! Date-specific confirmations remain unconfirmed on the template.');
      setTimeout(() => setSuccessNote(null), 3500);
    } catch (err: any) {
      setErrorNote(err?.message || 'Failed to publish recurring menu.');
    } finally {
      setIsPublishing(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl p-5 sm:p-6 border border-slate-200/90 shadow-subtle space-y-6">
      <div className="flex flex-col gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Manual Menu Management
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-0.5">
              Manual Schedule Editor
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage regular dishes, alternative groups (OR), special serving conditions, and date-specific confirmations.
            </p>
          </div>

          {/* Preview toggle */}
          <button
            type="button"
            onClick={() => setPreviewMode((p) => !p)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-colors ${
              previewMode
                ? 'bg-chitkara text-white border-chitkara'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {previewMode ? <Edit3 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{previewMode ? 'Back to Editor' : 'Preview Student View'}</span>
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleSaveDraftClick}
            disabled={isPublishing}
            className="flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors"
          >
            <Save className="w-4 h-4 text-slate-500" />
            <span>Save Draft</span>
          </button>

          {onPublishRecurring && (
            <button
              onClick={handlePublishRecurringClick}
              disabled={isPublishing}
              className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs shadow-xs transition-colors active-press disabled:opacity-60"
            >
              <Repeat className="w-4 h-4" />
              <span>{isPublishing ? 'Publishing...' : 'Publish Recurring Menu'}</span>
            </button>
          )}

          <button
            onClick={handlePublishOverride}
            disabled={isPublishing}
            className="flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-chitkara hover:bg-chitkara-dark text-white font-extrabold text-xs shadow-xs transition-colors active-press disabled:opacity-60"
          >
            <Send className="w-4 h-4" />
            <span>{isPublishing ? 'Publishing...' : 'Publish Week Override'}</span>
          </button>
        </div>
      </div>

      {successNote && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-600" />
          <span>{successNote}</span>
        </div>
      )}

      {errorNote && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-red-600" />
          <span>{errorNote}</span>
        </div>
      )}

      {/* Day Selector */}
      <div className="space-y-1.5">
        <label className="text-xs font-bold uppercase tracking-wider text-slate-600">
          Select Day:
        </label>
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
          {availableDates.map((dateStr) => {
            const dayMeals = menu.days[dateStr] || [];
            const dayName = dayMeals[0]?.dayOfWeek || dateStr;
            const isSelected = dateStr === selectedDate;

            return (
              <button
                key={dateStr}
                onClick={() => setSelectedDate(dateStr)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all border shrink-0 ${
                  isSelected
                    ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <span>{dayName}</span>
                <span className="text-[10px] block opacity-75">{dateStr.split('-').slice(1).join('/')}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Meal Slot Tabs */}
      <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/80">
        {[
          { id: 'breakfast', label: 'Breakfast' },
          { id: 'lunch', label: 'Lunch' },
          { id: 'snacks', label: 'Snacks' },
          { id: 'dinner', label: 'Dinner' },
        ].map((slot) => (
          <button
            key={slot.id}
            onClick={() => setSelectedSlot(slot.id)}
            className={`py-2 rounded-lg text-xs font-bold transition-all ${
              selectedSlot === slot.id
                ? 'bg-white text-chitkara shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {slot.label}
          </button>
        ))}
      </div>

      {currentMeal && (
        <div className="bg-slate-50/70 rounded-2xl p-4 sm:p-5 border border-slate-200 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                {currentMeal.dayOfWeek} • {currentMeal.name}
              </h3>
              <p className="text-xs text-slate-500">
                {currentMeal.dishes.length} menu entries in this slot
              </p>
            </div>

            {!previewMode && (
              <div className="flex items-center gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  <input
                    type="time"
                    value={currentMeal.startTime}
                    onChange={(e) => handleTimingChange(e.target.value, currentMeal.endTime)}
                    className="bg-transparent text-xs font-bold text-slate-800 focus:outline-hidden"
                  />
                  <span>–</span>
                  <input
                    type="time"
                    value={currentMeal.endTime}
                    onChange={(e) => handleTimingChange(currentMeal.startTime, e.target.value)}
                    className="bg-transparent text-xs font-bold text-slate-800 focus:outline-hidden"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setShowCopyModal(true)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-xs font-bold text-slate-700 transition-colors"
                >
                  <Copy className="w-3.5 h-3.5 text-slate-500" />
                  <span>Copy Meal</span>
                </button>
              </div>
            )}
          </div>

          {previewMode ? (
            <div className="bg-white rounded-xl p-4 border border-slate-200 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Student-Facing Preview ({formatFriendlyDate(selectedDate)})
              </p>
              <MealDishesGrid
                dishes={currentMeal.dishes}
                isToday={selectedDate === todayStr}
              />
            </div>
          ) : (
            <>
              <div className="space-y-2.5">
                {currentMeal.dishes.map((dish) => {
                  const resolved = resolveDishStructure(dish);

                  if (resolved.itemType === 'alternative') {
                    return (
                      <div
                        key={dish.id}
                        className="bg-amber-50/60 p-3.5 rounded-xl border border-amber-200/90 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-2 py-0.5 rounded-xs">
                              Alternatives · Any One
                            </span>
                            <span className="text-[11px] text-slate-500 font-medium">
                              {resolved.confirmedOptionId
                                ? `Confirmed: ${resolved.confirmedDishName}`
                                : 'Unconfirmed (subject to availability)'}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleAddOptionToGroup(dish.id)}
                              className="text-[11px] font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 px-2 py-1 rounded-lg"
                            >
                              + Option
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDish(dish.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                              title="Delete alternative group"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        <div className="space-y-2">
                          {resolved.options.map((opt) => {
                            const isConfirmed = resolved.confirmedOptionId === opt.id;
                            return (
                              <div
                                key={opt.id}
                                className={`bg-white p-2.5 rounded-lg border flex flex-col sm:flex-row sm:items-center gap-2 ${
                                  isConfirmed ? 'border-emerald-300 ring-1 ring-emerald-200' : 'border-slate-200'
                                }`}
                              >
                                <div className="flex items-center gap-2 flex-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleUpdateOption(dish.id, opt.id, {
                                        isVegetarian: !opt.isVegetarian,
                                      })
                                    }
                                    className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${
                                      opt.isVegetarian
                                        ? 'border-emerald-600 bg-emerald-50'
                                        : 'border-red-600 bg-red-50'
                                    }`}
                                    title="Toggle veg / non-veg"
                                  >
                                    <span
                                      className={`w-2 h-2 rounded-full ${
                                        opt.isVegetarian ? 'bg-emerald-600' : 'bg-red-600'
                                      }`}
                                    />
                                  </button>

                                  <input
                                    type="text"
                                    value={opt.name}
                                    onChange={(e) =>
                                      handleUpdateOption(dish.id, opt.id, { name: e.target.value })
                                    }
                                    className="flex-1 text-xs sm:text-sm font-semibold text-slate-800 px-2 py-1 rounded-md border border-transparent focus:border-slate-300 focus:outline-hidden"
                                  />
                                </div>

                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <input
                                    type="text"
                                    value={opt.servingCondition || ''}
                                    onChange={(e) =>
                                      handleUpdateOption(dish.id, opt.id, {
                                        servingCondition: e.target.value || undefined,
                                      })
                                    }
                                    placeholder="Condition (e.g. Once a month)"
                                    className="text-[11px] px-2 py-1 rounded-md border border-slate-200 text-slate-600 w-36 bg-slate-50 focus:bg-white focus:outline-hidden"
                                  />

                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleConfirmAlternative(
                                        dish.id,
                                        isConfirmed ? undefined : opt.id
                                      )
                                    }
                                    className={`px-2 py-1 rounded-md text-[11px] font-bold border inline-flex items-center gap-1 ${
                                      isConfirmed
                                        ? 'bg-emerald-600 text-white border-emerald-600'
                                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-800'
                                    }`}
                                    title="Confirm this alternative for this specific date"
                                  >
                                    {isConfirmed ? (
                                      <>
                                        <CheckCircle2 className="w-3 h-3" />
                                        <span>Confirmed</span>
                                      </>
                                    ) : (
                                      <span>Confirm</span>
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleRemoveOptionFromGroup(dish.id, opt.id)}
                                    className="p-1 text-slate-400 hover:text-red-600 rounded"
                                    title="Remove option"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {resolved.confirmedOptionId && (
                          <button
                            type="button"
                            onClick={() => handleConfirmAlternative(dish.id, undefined)}
                            className="text-[11px] font-semibold text-amber-800 hover:underline"
                          >
                            Clear date confirmation (reset to &ldquo;Subject to availability&rdquo;)
                          </button>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div
                      key={dish.id}
                      className="bg-white p-3 rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between gap-2 flex-wrap sm:flex-nowrap"
                    >
                      <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                        <button
                          type="button"
                          onClick={() =>
                            mutateCurrentMeal((meal) => {
                              const d = meal.dishes.find((x) => x.id === dish.id);
                              if (d) d.isVegetarian = !d.isVegetarian;
                            })
                          }
                          className={`w-6 h-6 rounded-md border flex items-center justify-center shrink-0 ${
                            dish.isVegetarian
                              ? 'border-emerald-600 bg-emerald-50'
                              : 'border-red-600 bg-red-50'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              dish.isVegetarian ? 'bg-emerald-600' : 'bg-red-600'
                            }`}
                          />
                        </button>

                        <input
                          type="text"
                          value={dish.name}
                          onChange={(e) =>
                            mutateCurrentMeal((meal) => {
                              const d = meal.dishes.find((x) => x.id === dish.id);
                              if (d) d.name = e.target.value;
                            })
                          }
                          className="flex-1 text-sm font-semibold text-slate-800 bg-transparent focus:bg-slate-50 px-2 py-0.5 rounded-md focus:outline-hidden"
                        />
                      </div>

                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={dish.servingCondition || ''}
                          onChange={(e) =>
                            mutateCurrentMeal((meal) => {
                              const d = meal.dishes.find((x) => x.id === dish.id);
                              if (d) {
                                d.servingCondition = e.target.value || undefined;
                                d.itemType = e.target.value ? 'special_frequency' : 'regular';
                              }
                            })
                          }
                          placeholder="Condition"
                          className="text-[11px] border border-slate-200 rounded-lg px-2 py-1 text-slate-600 bg-slate-50 w-28"
                        />

                        <select
                          value={dish.category || 'Main'}
                          onChange={(e) =>
                            mutateCurrentMeal((meal) => {
                              const d = meal.dishes.find((x) => x.id === dish.id);
                              if (d) d.category = e.target.value as Dish['category'];
                            })
                          }
                          className="text-xs border border-slate-200 rounded-lg px-2 py-1 text-slate-600 bg-white"
                        >
                          <option value="Main">Main</option>
                          <option value="Breads">Breads</option>
                          <option value="Rice">Rice</option>
                          <option value="Dessert">Dessert</option>
                          <option value="Beverage">Beverage</option>
                          <option value="Sides">Sides</option>
                          <option value="Salad">Salad</option>
                        </select>

                        <button
                          type="button"
                          onClick={() => handleDeleteDish(dish.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                          title="Delete dish"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add Item Form (Regular / Alternative Group / Special Frequency) */}
              <form
                onSubmit={handleAddDish}
                className="bg-white p-3.5 rounded-xl border border-dashed border-slate-300 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Add New Item
                  </span>
                  <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                    {(
                      [
                        { id: 'regular', label: 'Regular' },
                        { id: 'alternative', label: 'Alternative (OR)' },
                        { id: 'special_frequency', label: 'Special Freq.' },
                      ] as { id: MenuItemType; label: string }[]
                    ).map((t) => (
                      <button
                        type="button"
                        key={t.id}
                        onClick={() => setNewItemType(t.id)}
                        className={`px-2 py-1 rounded-md text-[11px] font-bold ${
                          newItemType === t.id
                            ? 'bg-white text-slate-900 shadow-2xs'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newDishName}
                    onChange={(e) => setNewDishName(e.target.value)}
                    placeholder={
                      newItemType === 'alternative'
                        ? 'Option 1 (e.g. Aloo Shimla Mirch)'
                        : 'Dish name (e.g. Dal Makhani)'
                    }
                    className="text-xs sm:text-sm rounded-xl border border-slate-300 p-2.5 text-slate-800 bg-white focus:outline-hidden focus:border-chitkara"
                  />

                  {newItemType === 'alternative' ? (
                    <input
                      type="text"
                      value={newAltOptionB}
                      onChange={(e) => setNewAltOptionB(e.target.value)}
                      placeholder="Option 2 (e.g. Aloo Baingan Masala)"
                      className="text-xs sm:text-sm rounded-xl border border-amber-300 p-2.5 text-slate-800 bg-amber-50/30 focus:outline-hidden focus:border-chitkara"
                    />
                  ) : (
                    <select
                      value={newDishCategory}
                      onChange={(e) => setNewDishCategory(e.target.value as Dish['category'])}
                      className="text-xs sm:text-sm rounded-xl border border-slate-300 p-2.5 text-slate-700 bg-white"
                    >
                      <option value="Main">Main Course</option>
                      <option value="Breads">Breads / Roti</option>
                      <option value="Rice">Rice</option>
                      <option value="Dessert">Dessert</option>
                      <option value="Beverage">Beverage</option>
                      <option value="Sides">Sides</option>
                      <option value="Salad">Salad</option>
                    </select>
                  )}
                </div>

                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  {(newItemType === 'alternative' || newItemType === 'special_frequency') && (
                    <input
                      type="text"
                      value={newServingCondition}
                      onChange={(e) => setNewServingCondition(e.target.value)}
                      placeholder={
                        newItemType === 'special_frequency'
                          ? 'Serving condition (e.g. Once a month)'
                          : 'Condition (default: Alternate weeks · Subject to availability)'
                      }
                      className="flex-1 text-xs rounded-xl border border-slate-200 p-2.5 text-slate-700 bg-slate-50 focus:bg-white focus:outline-hidden"
                    />
                  )}
                  <button
                    type="submit"
                    className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs transition-colors shrink-0 ml-auto"
                  >
                    <Plus className="w-4 h-4" />
                    <span>
                      {newItemType === 'alternative' ? 'Add Alternative Group' : 'Add Dish'}
                    </span>
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      )}

      {showCopyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white rounded-2xl p-5 shadow-xl border border-slate-200 space-y-4">
            <h4 className="text-base font-extrabold text-slate-900">
              Copy {currentMeal?.name} to Another Day
            </h4>
            <p className="text-xs text-slate-500">
              Replicate dishes and timings from {currentMeal?.dayOfWeek} (clears date-specific confirmations):
            </p>
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                Target Day:
              </label>
              <select
                value={copyTargetDate}
                onChange={(e) => setCopyTargetDate(e.target.value)}
                className="w-full p-2 text-xs font-semibold rounded-lg border border-slate-300 text-slate-800"
              >
                {availableDates.map((dStr) => (
                  <option key={dStr} value={dStr}>
                    {formatFriendlyDate(dStr)}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCopyModal(false)}
                className="flex-1 py-2 text-xs font-bold text-slate-600 border border-slate-300 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCopyMeal}
                className="flex-1 py-2 text-xs font-extrabold text-white bg-chitkara hover:bg-chitkara-dark rounded-xl"
              >
                Copy Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
