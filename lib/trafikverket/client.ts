/**
 * Trafikverket Open API client
 * 
 * Handles communication with Trafikverket's realtime train position API.
 * Raw response handling lives here; normalization happens in adapter.ts.
 * 
 * API docs: https://www.trafikverket.se/tjanster/oppna-data/
 * Train position endpoint likely: /TrainPosition
 */

export interface TrafikverketRawTrain {
  TrainNumber?: string;
  Latitude?: number | string;
  Longitude?: number | string;
  Bearing?: number | string;
  Speed?: number | string;
  LastUpdatedDateTime?: string;
  TrainOperator?: string;
  [key: string]: unknown;
}

interface TrafikverketApiConfig {
  apiKey: string;
  baseUrl: string;
  timeout: number;
}

class TrafikverketClient {
  private config: TrafikverketApiConfig;

  constructor(apiKey: string) {
    this.config = {
      apiKey,
      baseUrl: 'https://api.trafikinfo.trafikverket.se/v2/data.json',
      timeout: 15000,
    };
  }

  /**
   * Build an SSEQ (Trafikverket's query format) request for train positions
   * 
   * API Reference: https://data.trafikverket.se/documentation/datacache/testbench
   * The key is including the correct namespace: "järnväg.trafikinfo"
   * Response includes nested Train and Position objects
   */
  private buildTrainPositionQuery(): string {
    return `
<REQUEST>
  <LOGIN authenticationkey="${this.config.apiKey}" />
  <QUERY objecttype="TrainPosition" namespace="järnväg.trafikinfo" schemaversion="1.1" limit="10000">
  </QUERY>
</REQUEST>
    `.trim();
  }

  /**
   * Fetch train positions from Trafikverket API
   * Returns raw response; does not normalize yet.
   */
  async fetchTrainPositions(): Promise<TrafikverketRawTrain[]> {
    try {
      const query = this.buildTrainPositionQuery();
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

      console.log(`[Trafikverket] Fetching train positions...`);

      const response = await fetch(this.config.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'text/plain',
        },
        body: query,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        console.error(
          `[Trafikverket] API error: ${response.status} ${response.statusText}`
        );
        throw new Error(
          `Trafikverket API error: ${response.status} ${response.statusText}`
        );
      }

      const data = await response.json();
      console.log(`[Trafikverket] Response received`, data);

      const trains = this.extractTrains(data) ?? [];
      console.log(`[Trafikverket] Extracted ${trains.length} train records`);
      return trains;
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          console.error('[Trafikverket] Request timeout');
          throw new Error('Trafikverket API request timeout');
        }
        console.error('[Trafikverket] Fetch failed:', error.message);
      }
      throw error;
    }
  }

  /**
   * Extract train records from Trafikverket response
   * The actual response structure has TrainPosition array with nested Train and Position objects
   * Defensive: extracts lat/lon from WGS84 "POINT (lon lat)" format
   */
  private extractTrains(data: unknown): TrafikverketRawTrain[] | null {
    if (!data || typeof data !== 'object') {
      console.warn('[Trafikverket] Response is not an object:', typeof data);
      return null;
    }

    const response = (data as Record<string, unknown>).RESPONSE;
    if (!response || typeof response !== 'object') {
      console.warn('[Trafikverket] No RESPONSE field in data');
      return null;
    }

    const result = (response as Record<string, unknown>).RESULT;
    if (!Array.isArray(result) || result.length === 0) {
      console.warn('[Trafikverket] RESULT is not an array or is empty');
      return null;
    }

    const resultItem = result[0];
    if (!resultItem || typeof resultItem !== 'object') {
      console.warn('[Trafikverket] First RESULT item is not an object');
      return null;
    }

    const positionData = (resultItem as Record<string, unknown>).TrainPosition;
    if (!Array.isArray(positionData)) {
      console.warn('[Trafikverket] TrainPosition is not an array:', typeof positionData);
      return null;
    }

    // Transform Trafikverket's nested structure into flat records
    const trains: TrafikverketRawTrain[] = positionData.map((item: any) => {
      const train = item?.Train || {};
      const position = item?.Position || {};
      
      // Parse WGS84 "POINT (lon lat)" format
      let lat: number | undefined;
      let lon: number | undefined;
      const wgs84 = position?.WGS84 as string;
      if (typeof wgs84 === 'string') {
        const match = wgs84.match(/POINT\s*\(\s*([-\d.]+)\s+([-\d.]+)\s*\)/);
        if (match) {
          lon = parseFloat(match[1]);
          lat = parseFloat(match[2]);
        }
      }

      return {
        OperationalTrainNumber: train.OperationalTrainNumber,
        AdvertisedTrainNumber: train.AdvertisedTrainNumber,
        Latitude: lat,
        Longitude: lon,
        Bearing: item?.Bearing,
        Speed: item?.Speed,
        ModifiedTime: item?.ModifiedTime || item?.TimeStamp,
        TrainOwner: item?.TrainOwner,
        // Include original for debugging
        _raw: item,
      };
    });

    console.log(`[Trafikverket] Successfully extracted ${trains.length} trains`);
    return trains;
  }
}

export default TrafikverketClient;
