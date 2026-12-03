import { describe, expect, it } from 'vitest'
import { coloreSezione } from '../src/shared/colore-sezione'

describe('colore delle sezioni nella scheda del paziente', () => {
  it('segue l’obiettivo della sezione', () => {
    expect(coloreSezione('Blocco A', 'ipertrofia')).toBe('ipertrofia')
    expect(coloreSezione('Forza', 'eccentrica')).toBe('eccentrica')
    expect(coloreSezione('Forza', 'non_conta')).toBe('grigio')
  })
  it('senza obiettivo guarda il nome, e nel dubbio è grigio', () => {
    expect(coloreSezione('Forza', null)).toBe('forza')
    expect(coloreSezione('Riscaldamento', null)).toBe('grigio')
    expect(coloreSezione('Esercizi')).toBe('grigio')
  })
})
