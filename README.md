# Sweden Rail Pulse

A beautiful, calm, real-time visualization of Sweden's long-distance passenger trains.

## What this is

A map-first web application that shows live or near-live train positions across Sweden. The focus is on long-distance passenger trains, creating a sense of the "pulse" of the Swedish rail system.

## What this is not

- Not a journey planner or timetable
- Not a transit app (no trip optimization)
- Not a clone of Trafikverket's official Tågkartan
- Not an operations-heavy dashboard
- Not designed for railway staff or system operators

## Getting started

### Prerequisites

- Node.js 18+
- npm or yarn

### Installation

```bash
# Clone the repository
git clone https://github.com/djungenkungen/Luro.git
cd Luro

# Install dependencies
npm install

# Copy environment template
cp .env.example .env.local
```

### Running the app

#### Development (mock mode)

```bash
npm run dev
```

Open [http://localhost:3000/tagpuls](http://localhost:3000/tagpuls)

Mock mode is the default. This provides realistic simulated trains for development and design work.

#### Development (live mode)

1. Get a Trafikverket API key from [trafikverket.se](https://www.trafikverket.se/tjanster/oppna-data/)
2. Set environment variables in `.env.local`:

```
NEXT_PUBLIC_TRAIN_DATA_SOURCE=live
TRAFIKVERKET_API_KEY=your_key_here
```

3. Run:

```bash
npm run dev
```

#### Production build

```bash
npm run build
npm start
```

## Architecture overview

The codebase is organized by concern, not by feature. This makes it easy to:
- Adapt to changes in the external API
- Test components in isolation
- Expand to other train types later

### Core layers

1. **Source ingestion** (`lib/trafikverket/`)
   - `client.ts`: Raw Trafikverket API communication
   - `adapter.ts`: Defensive conversion to internal model
   - `mock.ts`: Realistic fake data for dev/testing
   - `index.ts`: Orchestration layer

2. **Data normalization** (`lib/trafikverket/adapter.ts`)
   - Converts uncertain external fields to a clean internal model
   - Drops invalid records safely
   - No UI layer sees raw external data

3. **Domain types** (`lib/types/train.ts`)
   - `NormalizedTrain`: Single contract for all train data
   - `TrainClassification`: Result of classification logic
   - `TrainStats`: Derived summary statistics

4. **Business logic** (`lib/classification/`)
   - `config.ts`: Allowlists, categories, routes
   - `longDistance.ts`: Rules for identifying long-distance trains
   - **Principle**: Easily reconfigure for different train types without UI changes

5. **Stats derivation** (`lib/stats/summary.ts`)
   - Lightweight calculations from train data
   - Averages, counts, corridor detection

6. **Map rendering** (`components/map/`, `lib/map/utils.ts`)
   - MapLibre GL-based visualization
   - Efficient marker rendering
   - Click interaction for train details

7. **UI components** (`components/ui/`)
   - `StatsBar`: Summary statistics (minimal, calm)
   - `TrainDetailSheet`: Train details on selection
   - `StatsBar`, `TrainDetailSheet`: Non-intrusive overlays

### Data flow

```
External API (Trafikverket) → Client (raw HTTP)
  ↓
Adapter (normalize to NormalizedTrain)
  ↓
Classification (filter to long-distance)
  ↓
Stats (derive summary metrics)
  ↓
UI Components (map + overlay)
```

All uncertainty stays in the adapter layer. UI components consume clean data.

## Configuration

### Train source

Edit `.env.local`:

```
# Mock (development default)
NEXT_PUBLIC_TRAIN_DATA_SOURCE=mock

# Live (requires Trafikverket API key)
NEXT_PUBLIC_TRAIN_DATA_SOURCE=live
TRAFIKVERKET_API_KEY=your_key_here
```

### Train classification

Edit `.env.local`:

```
# Show only long-distance trains (MVP default)
NEXT_PUBLIC_TRAIN_CLASSIFICATION_MODE=longDistanceOnly

# Show all passenger trains (post-MVP)
NEXT_PUBLIC_TRAIN_CLASSIFICATION_MODE=allPassenger
```

To customize which trains are considered "long-distance", edit:
- `lib/classification/config.ts` for operator/category/route lists
- `lib/classification/longDistance.ts` for classification logic

No UI component knows about these rules.

## Design principles

### 1. Separation of concerns

- Source adapter: handles API uncertainty
- Classification: handles business rules
- UI: knows only about NormalizedTrain
- Stats: pure functions with no side effects

### 2. Mock mode is production-quality

Mock trains move smoothly along realistic Swedish routes.
Used to:
- Develop and test UI without API dependency
- Demo the product
- Validate architecture

### 3. Graceful degradation

- Malformed train records: dropped silently (logged)
- Missing fields: handled with optional types
- API failure in live mode: falls back to mock (with warning)
- Network timeout: handled cleanly

### 4. Normalization first

All external data is normalized to `NormalizedTrain` as early as possible.
UI components never see raw Trafikverket fields.

## Expanding to all passenger trains

Currently, the app filters to long-distance long-distance trains only.

To show **all passenger trains**:

1. Change environment variable:
   ```
   NEXT_PUBLIC_TRAIN_CLASSIFICATION_MODE=allPassenger
   ```

2. Optional: Tune `lib/classification/longDistance.ts` to accept more categories.

The map, stats, and UI components require **no changes**.

## Technology stack

- **Framework**: Next.js (App Router)
- **UI**: React 19
- **Styling**: Tailwind CSS
- **Mapping**: MapLibre GL JS
- **Language**: TypeScript
- **Icons**: lucide-react
- **External data**: Trafikverket Open API

## Project structure

```
lib/
  types/
    train.ts                  # Core normalized train model
  trafikverket/
    client.ts                 # Raw API communication
    adapter.ts                # Normalization (defensive parsing)
    mock.ts                   # Simulated train data
    index.ts                  # Orchestration
  classification/
    config.ts                 # Classification configuration (allowlists, etc.)
    longDistance.ts           # Long-distance train filtering logic
  stats/
    summary.ts                # Stats calculation from train data
  map/
    utils.ts                  # Map helpers (colors, SVG markers, etc.)

components/
  map/
    TrainMap.tsx              # Main map component (MapLibre GL)
  ui/
    StatsBar.tsx              # Summary statistics display
    TrainDetailSheet.tsx      # Train detail panel overlay

app/
  tagpuls/
    layout.tsx                # Page layout
    page.tsx                  # Main app page
  api/
    trains/
      route.ts                # GET /api/trains endpoint
```

## Development notes

### Adding a new data source

1. Create a new client in `lib/trafikverket/newSource.ts`
2. Create an adapter that normalizes to `NormalizedTrain`
3. Update `lib/trafikverket/index.ts` orchestration
4. Add environment variable to switch sources

### Customizing classification

Modify:
- `lib/classification/config.ts`: operators, categories, routes, distance thresholds
- `lib/classification/longDistance.ts`: classification logic

No UI changes needed.

### Changing the map style or provider

MapLibre uses a JSON style specification. Swap the URL in `components/map/TrainMap.tsx`:

```tsx
style: 'https://your-style-server.com/style.json',
```

Popular options:
- OSM Bright: `https://demotiles.maplibre.org/style.json`
- OpenTopoMap: community styles available

### Performance notes

- Mock data: generates ~12 trains, updates smoothly
- Live data: adapter handles many trains gracefully
- Stats: computed on-demand (fast)
- Map rendering: MapLibre is optimized for many markers

## Known limitations & next steps

### MVP scope

- ✅ Long-distance trains only
- ✅ Near-real-time positions
- ✅ Train detail view
- ✅ Summary stats
- ✅ Mock and live modes
- ✅ Clean architecture for expansion

### Likely next steps

1. Expand classification to include **all passenger trains**
2. Add **route/corridor filters** (e.g., "show only trains between Stockholm and Gothenburg")
3. Experiment with **train trails** (historical positions over time)
4. Add **night mode** styling
5. Improve **mobile responsiveness**

### Future possibilities

- Follow a specific train
- Station-centric view
- Operator filters
- Weather overlays
- Historical playback (if data strategy allows)

## Contributing

See the project vision and architecture details in `CLAUDE.md`.

## License

Private project. See repository for details.

## Contact

For questions about the project, architecture, or data sources:
- Check `CLAUDE.md` for vision and principles
- Review code comments in lib/ for assumptions

---

**Last updated**: March 31, 2026
**Status**: MVP - Long-distance trains
**Data source**: Trafikverket Open API (live mode) / Simulated data (mock mode)
