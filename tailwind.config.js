/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/renderer/index.html', './src/renderer/src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Light liquid-glass palette. Soft whites, layered translucency,
        // restrained accent. Premium, not trendy.
        surface: {
          0: '#ffffff',         // pure white — top of glass stack
          50: '#fbfcfd',        // near-white panel
          100: '#f4f6f9',       // base canvas
          200: '#eef1f6',       // recessed
          300: '#e3e8f0',       // borders / dividers
          400: '#d4dbe6',       // strong border
          500: '#b8c2d2'        // muted border
        },
        ink: {
          900: '#0f172a',       // primary text
          800: '#1e293b',       // headings
          700: '#334155',       // body
          600: '#475569',       // secondary
          500: '#64748b',       // tertiary
          400: '#94a3b8',       // muted
          300: '#cbd5e1',       // placeholder
          200: '#e2e8f0'        // faint
        },
        accent: {
          DEFAULT: '#3b6df6',   // refined blue, not Tailwind default
          hover: '#5485ff',
          soft: '#e8efff',      // tinted background
          ring: '#3b6df633'
        },
        danger: '#e5484d',
        success: '#30a46c',
        warn: '#f5a623'
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'SF Mono', 'Menlo', 'Consolas', 'monospace']
      },
      boxShadow: {
        // Liquid glass — layered, soft, never harsh neon glow.
        glass: '0 1px 0 rgba(255,255,255,0.9) inset, 0 1px 2px rgba(15,23,42,0.04), 0 8px 24px rgba(15,23,42,0.06)',
        glassStrong: '0 1px 0 rgba(255,255,255,0.95) inset, 0 1px 3px rgba(15,23,42,0.06), 0 12px 32px rgba(15,23,42,0.08)',
        panel: '0 1px 0 rgba(255,255,255,0.9) inset, 0 2px 4px rgba(15,23,42,0.05), 0 20px 48px rgba(15,23,42,0.10)',
        raised: '0 1px 2px rgba(15,23,42,0.08), 0 4px 12px rgba(15,23,42,0.06)',
        button: '0 1px 0 rgba(255,255,255,0.4) inset, 0 1px 2px rgba(15,23,42,0.12)',
        buttonHover: '0 1px 0 rgba(255,255,255,0.5) inset, 0 2px 6px rgba(15,23,42,0.16)',
        focus: '0 0 0 3px var(--tw-shadow-color)',
        inner: 'inset 0 1px 2px rgba(15,23,42,0.06)'
      },
      backdropBlur: {
        glass: '20px',
        xs: '4px'
      },
      animation: {
        'fade-in': 'fadeIn 200ms ease-out',
        'slide-up': 'slideUp 240ms cubic-bezier(0.16, 1, 0.3, 1)',
        'slide-in-right': 'slideInRight 240ms cubic-bezier(0.16, 1, 0.3, 1)',
        'pulse-soft': 'pulseSoft 2s ease-in-out infinite'
      },
      keyframes: {
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        slideUp: {
          from: { opacity: '0', transform: 'translateY(8px) scale(0.98)' },
          to: { opacity: '1', transform: 'translateY(0) scale(1)' }
        },
        slideInRight: {
          from: { opacity: '0', transform: 'translateX(12px)' },
          to: { opacity: '1', transform: 'translateX(0)' }
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.5' }
        }
      },
      borderRadius: {
        xl: '12px',
        '2xl': '16px'
      }
    }
  },
  plugins: []
}
