import { describe, expect, it } from 'vitest'
import { bmr, calorieTarget, ftInToCm, lbToKg, macroTargets, tdee } from './calories'

describe('Mifflin-St Jeor', () => {
  it('computes male BMR', () => {
    // 10*80 + 6.25*180 - 5*30 + 5 = 800 + 1125 - 150 + 5 = 1780
    expect(bmr('male', 80, 180, 30)).toBe(1780)
  })

  it('computes female BMR', () => {
    // 10*65 + 6.25*165 - 5*28 - 161 = 650 + 1031.25 - 140 - 161 = 1380.25
    expect(bmr('female', 65, 165, 28)).toBeCloseTo(1380.25)
  })

  it('applies activity multiplier', () => {
    expect(tdee('male', 80, 180, 30, 'sedentary')).toBeCloseTo(1780 * 1.2)
    expect(tdee('male', 80, 180, 30, 'very_active')).toBeCloseTo(1780 * 1.9)
  })

  it('subtracts 500 kcal to lose, rounded to 10', () => {
    // TDEE = 1780 * 1.55 = 2759 → -500 = 2259 → rounds to 2260
    expect(calorieTarget('male', 80, 180, 30, 'moderate', 'lose')).toBe(2260)
  })

  it('adds 350 kcal to gain', () => {
    expect(calorieTarget('male', 80, 180, 30, 'moderate', 'gain')).toBe(3110)
  })

  it('never goes below safe floors', () => {
    expect(calorieTarget('female', 40, 150, 70, 'sedentary', 'lose')).toBe(1200)
    expect(calorieTarget('male', 45, 155, 75, 'sedentary', 'lose')).toBe(1500)
  })
})

describe('macros and units', () => {
  it('splits 30/40/30 into grams', () => {
    expect(macroTargets(2000)).toEqual({ protein: 150, carbs: 200, fat: 67 })
  })

  it('converts imperial units', () => {
    expect(ftInToCm(5, 6)).toBeCloseTo(167.6, 1)
    expect(lbToKg(150)).toBeCloseTo(68, 0)
  })
})
