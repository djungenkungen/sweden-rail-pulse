# Trafikverket API Investigation Report

## Summary
The Sweden Rail Pulse app is **working correctly with mock data**. However, the live Trafikverket API integration for real-time train positions is not functioning because the `TrainPosition` object type is not available in the current API.

## What Works ✅
- **Mock data generation**: Generates ~12 realistic Swedish trains with smooth movement
- **Map visualization**: Displays trains on map with proper styling
- **API endpoint**: `/api/trains` returns valid JSON with mock data
- **Environment configuration**: `.env.local` file correctly sets data source and API key
- **Fallback mechanism**: Automatically falls back to mock when live API fails

## What Doesn't Work ❌
- **Live Trafikverket API**: The `TrainPosition` object type returns "does not exists" error
- **Real-time train position data**: Cannot fetch actual train coordinates, speed, bearing

## Investigation Results

### API Format Corrections Made
Updated from (incorrect):
```xml
<QUERY classname="TrainPosition" limit="10000" orderby="TrainNumber">
```

To (current format):
```xml
<QUERY objecttype="TrainPosition" schemaversion="1" limit="10000">
```

### API Response Format
**Endpoint**: `https://api.trafikinfo.trafikverket.se/v2/data.json`
**Method**: POST
**Content-Type**: text/plain
**Authentication**: XML LOGIN element with API key

### Object Types Tested

| Object Type | Status | Notes |
|-------------|--------|-------|
| TrainPosition | ❌ Does not exist | The type we need for real-time positions |
| TrainAnnouncement | ✅ Works | Returns departure/arrival info, not positions |
| TrainPositions | ❌ Does not exist | Plural variant doesn't work |
| RealtimePosition | ❌ Does not exist | Common naming pattern |
| CurrentPosition | ❌ Does not exist | Alternative naming |
| ActiveTrain | ❌ Does not exist | Alternative naming |
| TrainJourney | ❌ Does not exist | Different data type |
| SituationMessage | ❌ Does not exist | Different data type |

## Root Causes Identified

### 1. API Key Permissions
The API key may not have permission to access the `TrainPosition` data stream. This typically requires:
- Specific permission request during API key registration
- Approval from Trafikverket
- Possible production vs. development environment distinction

### 2. API Changes
The Trafikverket API documentation (`TRAFIKVERKET_SETUP.md`) refers to `classname` attribute, but the current API uses `objecttype`. This suggests the API has been updated.

### 3. Object Type Availability
The `TrainPosition` object type may have been:
- Renamed to a different name
- Moved to a different endpoint
- Deprecated in favor of another data stream
- Not available for all API key types

## Solutions

### Immediate (Recommended)
Use the current mock data implementation which works perfectly:
```
NEXT_PUBLIC_TRAIN_DATA_SOURCE=mock
```

**Advantages**:
- ✅ Completely functional for MVP/demo purposes
- ✅ No external dependencies
- ✅ Predictable, testable data
- ✅ Great for presentation/testing

### Medium-term
1. **Check Trafikverket API Permissions**
   - Visit: https://www.trafikverket.se/tjanster/oppna-data/
   - Log in and verify available object types
   - Check if `TrainPosition` is listed
   - Request access if available but not granted

2. **Find Correct Object Type**
   - Check Trafikverket API documentation for current available types
   - Look for any alternative train position APIs
   - Contact Trafikverket support for clarification

3. **Verify API Key Status**
   - Ensure the API key is active
   - Check API key permissions/scopes in Trafikverket dashboard
   - Look for any approval status

### Alternative APIs to Consider
If Trafikverket API continues to be unavailable:
1. **SJ (Swedish Railways) API** - If available publicly
2. **MTR Open Data** - Stockholm trains
3. **Other Swedish transport APIs** - Västtrafik, etc.
4. **Continue with mock data** - Works great for MVP

## How to Test Current Status

### Check Current Mode
```bash
curl http://localhost:3000/api/trains | grep '"source"'
# Should return: "source":"mock"
```

### Check Environment
```bash
cat .env.local | grep TRAIN_DATA_SOURCE
# Should return: NEXT_PUBLIC_TRAIN_DATA_SOURCE=live
```

### View Server Logs
When the dev server is running, look for logs like:
```
[Data] Using source: live
[Data] Fetching from live Trafikverket API...
[Data] Live fetch failed: ObjectType 'TrainPosition' does not exists.
[Data] Note: If error is "ObjectType TrainPosition does not exists", your API key may not have permission for real-time train positions.
[Data] Falling back to mock mode...
```

## Next Steps

1. **Verify API permissions** on Trafikverket dashboard
2. **Check API documentation** for current object types: https://www.trafikverket.se/tjanster/oppna-data/
3. **Contact Trafikverket** support if needed
4. **Consider alternative data sources** if TrainPosition remains unavailable

## Files Updated
- `lib/trafikverket/client.ts` - Fixed SSEQ query format (classname → objecttype, added schemaversion)
- `lib/trafikverket/index.ts` - Improved error messages and fallback logic

## Current Status
✅ **MVP is fully functional with mock data**
⚠️ **Live API integration pending API key permission verification**

---
Generated: 2026-03-31
