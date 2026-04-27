# Trafikverket API Integration Setup

## Getting a Trafikverket API Key

### Step 1: Register on Trafikverket
1. Visit: https://api.trafikinfo.trafikverket.se/
2. Click "Get API key" or "Register"
3. Create an account with your email
4. Verify your email

### Step 2: Request Access to Train Position API
1. Log in to your Trafikverket account
2. Go to API Documentation
3. Request access to:
   - **TrainPosition** - Real-time train locations
   - **TrainAnnouncement** - Train service information (optional for MVP)

### Step 3: Get Your API Key
1. Once approved, you'll see your **API key** in the dashboard
2. Copy the key (you'll need this for `.env.local`)

## Configuration

Create `.env.local`:

```
NEXT_PUBLIC_TRAIN_DATA_SOURCE=live
TRAFIKVERKET_API_KEY=your_api_key_here
```

## API Endpoint Structure

**Base URL**: `https://api.trafikinfo.trafikverket.se/v2/data.json`

**Request Method**: POST

**Query Format**: SSEQ (Structured Streamable Query)

### Example Query Structure

```xml
<REQUEST>
  <LOGIN authenticationkey="YOUR_API_KEY" />
  <QUERY classname="TrainPosition" limit="1000" orderby="TrainNumber">
    <INCLUDE>
      TrainNumber,
      Latitude,
      Longitude,
      Bearing,
      Speed,
      LastUpdatedDateTime,
      TrainOperator
    </INCLUDE>
  </QUERY>
</REQUEST>
```

## Expected Response Structure

```json
{
  "RESPONSE": {
    "RESULT": [
      {
        "TRAIN": [
          {
            "TrainNumber": "1001",
            "Latitude": 59.3293,
            "Longitude": 18.0686,
            "Bearing": 180,
            "Speed": 180,
            "LastUpdatedDateTime": "2026-03-31T11:07:23Z",
            "TrainOperator": "SJ"
          },
          ...more trains...
        ]
      }
    ]
  }
}
```

## Troubleshooting

### "Invalid API key"
- Check that your key is correct in `.env.local`
- Make sure you haven't used spaces or quotes around the key

### "Access denied" / "TrainPosition not available"
- Confirm you requested access to TrainPosition in your Trafikverket account
- Access may take 24-48 hours after approval

### "Quota exceeded"
- Trafikverket has rate limits (typically 1000 requests/day for free tier)
- The app polls every 10 seconds, so ensure sufficient quota

### Empty response
- Check that trains are actually running (some may not be active outside business hours)
- Use the Trafikverket web app to verify train data is available

## Development Workflow

1. **Start with mock mode** (default):
   ```
   NEXT_PUBLIC_TRAIN_DATA_SOURCE=mock
   ```

2. **Test live mode incrementally**:
   ```
   NEXT_PUBLIC_TRAIN_DATA_SOURCE=live
   TRAFIKVERKET_API_KEY=your_key
   ```

3. **Check console logs** for API responses:
   - Open browser DevTools (F12)
   - Look for "Trafikverket fetch..." logs
   - Check the Network tab for API requests

4. **Once working**, commit `.env.local` to `.env.example` pattern (without the key)
