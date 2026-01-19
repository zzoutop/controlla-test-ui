# Controlla Test UI

A modern React application built with Vite.

## Getting Started

### Prerequisites

- Node.js (version 16 or higher)
- npm or yarn

### Installation

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables:
```bash
cp .env.example .env
```

Then edit `.env` and add your configuration values:
```env
VITE_CREATIVE_UPLOADS_BUCKET_NAME=your-bucket-name-here
```

**Note:** Environment variables in Vite must be prefixed with `VITE_` to be exposed to the client-side code.

### Development

Start the development server:
```bash
npm run dev
```

The app will be available at `http://localhost:5173`

### Build

Build for production:
```bash
npm run build
```

The built files will be in the `dist` directory.

### Preview Production Build

Preview the production build locally:
```bash
npm run preview
```

## Project Structure

```
controlla-test-ui/
├── src/
│   ├── App.jsx          # Main App component
│   ├── App.css          # App styles
│   ├── main.jsx         # Application entry point
│   └── index.css        # Global styles
├── index.html           # HTML template
├── vite.config.js       # Vite configuration
├── package.json         # Dependencies and scripts
└── README.md           # This file
```

## Environment Variables

The following environment variables are required:

- `VITE_CREATIVE_UPLOADS_BUCKET_NAME` - GCS bucket name for file uploads

Create a `.env` file in the root directory (see `.env.example` for a template). All environment variables must be prefixed with `VITE_` to be accessible in the client-side code.

## Technologies

- **React 18** - UI library
- **Vite** - Build tool and dev server
- **TypeScript** - Type safety
- **ESLint** - Code linting

## Next Steps

- Add routing with React Router
- Set up state management (Redux, Zustand, etc.)
- Add UI component library (Material-UI, Chakra UI, etc.)
- Configure testing (Vitest, React Testing Library)
