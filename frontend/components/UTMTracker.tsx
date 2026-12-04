'use client'
import { useEffect } from 'react'
import { saveUTM } from '@/lib/utm'

/**
 * Ирсэн холбоосын шошгыг хадгална.
 * ?ref=КОД — борлуулагчийн холбоос: дурын хуудсаар (бүтээгдэхүүн, ангилал, нүүр) ирсэн ч
 * захиалга тэр борлуулагчид бүртгэгдэнэ (checkout болон бүртгэл bp_referral_code-ийг уншина).
 */
export function UTMTracker() {
  useEffect(() => {
    saveUTM()
    try {
      const ref = new URLSearchParams(window.location.search).get('ref')?.trim().toUpperCase()
      if (ref && /^[A-Z0-9_-]{3,32}$/.test(ref)) localStorage.setItem('bp_referral_code', ref)
    } catch {}
  }, [])
  return null
}
