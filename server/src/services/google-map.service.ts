import puppeteer, { Browser, Page, Frame } from 'puppeteer';

export interface GoogleMapServiceConfig {
  apiKey: string;
  headless: boolean;
  frameRetryMax: number;
  frameRetryDelay: number;
  selectorTimeout: number;
  pageLoadTimeout: number;
}

export interface Direction {
  pano: string;
  label: string;
  heading: number | null;
}

export class GoogleMapService {
  private browser: Browser | null = null;
  private page: Page | null = null;
  private frame: Frame | null = null;
  private directions: Direction[] = [];
  private config: GoogleMapServiceConfig;
  private currentCoordinates: { lat: string; lng: string } = { lat: '0', lng: '0' };
  private _isDeadEnd: boolean = false;

  constructor(config: GoogleMapServiceConfig) {
    this.config = config;
  }

  getCurrentCoordinates(): { lat: string; lng: string } {
    return this.currentCoordinates;
  }

  /**
   * Check if a direction is pointing "back" (behind the viewer)
   * Back direction is around 180° (±45° tolerance)
   */
  private isBackDirection(heading: number | null): boolean {
    if (heading === null) return false;
    return heading > 135 && heading < 225;
  }

  /**
   * Returns true if current location is a dead end (only back direction available)
   */
  isDeadEnd(): boolean {
    return this._isDeadEnd;
  }

  /**
   * Extract actual coordinates from the Google Maps iframe
   * This method actively queries the iframe to get the current location
   */
  async extractCurrentCoordinates(): Promise<{ lat: string; lng: string }> {
    try {
      if (!this.frame) {
        throw new Error('Google Maps iframe not initialized');
      }

      // Inject script into iframe to use Google Maps API to get coordinates from pano ID
      const coords = await this.frame.evaluate((apiKey) => {
        return new Promise<{ lat: string; lng: string }>((resolve, reject) => {
          // @ts-expect-error - window is available in browser context
          const url = window.location.href;
          const panoMatch = url.match(/pano=([^&]+)/);

          if (!panoMatch) {
            // Try to extract coordinates from URL if available
            const locMatch = url.match(/location=([-\d.]+),([-\d.]+)/);
            if (locMatch) {
              resolve({ lat: locMatch[1], lng: locMatch[2] });
              return;
            }
            reject(new Error('Could not find pano or location in URL'));
            return;
          }

          const panoId = panoMatch[1];

          // Use Google Maps JavaScript API to get coordinates from pano ID
          // Load the API if not already loaded
          // @ts-expect-error - google is available when Maps API is loaded
          if (typeof google !== 'undefined' && google.maps) {
            // @ts-expect-error - google.maps is available
            const sv = new google.maps.StreetViewService();
            sv.getPanorama({ pano: panoId }, (data: any, status: any) => {
              // @ts-expect-error - google.maps is available
              if (status === google.maps.StreetViewStatus.OK && data) {
                const location = data.location.latLng;
                resolve({
                  lat: location.lat().toString(),
                  lng: location.lng().toString(),
                });
              } else {
                reject(new Error(`Failed to get pano data: ${status}`));
              }
            });
          } else {
            // Load Google Maps API dynamically
            // @ts-expect-error - document is available in browser context (Puppeteer page.evaluate)
            const script = document.createElement('script');
            script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}`;
            script.onload = () => {
              // @ts-expect-error - google.maps is available after load
              const sv = new google.maps.StreetViewService();
              sv.getPanorama({ pano: panoId }, (data: any, status: any) => {
                // @ts-expect-error - google.maps is available
                if (status === google.maps.StreetViewStatus.OK && data) {
                  const location = data.location.latLng;
                  resolve({
                    lat: location.lat().toString(),
                    lng: location.lng().toString(),
                  });
                } else {
                  reject(new Error(`Failed to get pano data: ${status}`));
                }
              });
            };
            script.onerror = () => reject(new Error('Failed to load Google Maps API'));
            // @ts-expect-error - document is available in browser context (Puppeteer page.evaluate)
            document.head.appendChild(script);
          }
        });
      }, this.config.apiKey);

      // Update the cached value
      this.currentCoordinates = coords;
      return coords;
    } catch (error) {
      console.error('Failed to extract current coordinates:', error);
      // Return cached value as fallback
      return this.currentCoordinates;
    }
  }

  private generateHtml(options?: {
    coordinates?: { lat: string; lng: string };
    pano?: string;
    heading?: string;
  }) {
    if (!this.config.apiKey) {
      throw new Error(
        'Google Maps API key is not configured. Set GOOGLE_MAPS_API_KEY environment variable.'
      );
    }

    let locationParam = '';
    if (options?.pano) {
      // Use pano ID if available (more precise)
      locationParam = `pano=${options.pano}`;
    } else {
      // Fall back to coordinates
      const coords = options?.coordinates || this.currentCoordinates;
      locationParam = `location=${coords.lat},${coords.lng}`;
    }

    const heading = options?.heading || '45';

    return `
      <!DOCTYPE html>
      <html>
      <head>
      </head>
      <body>
      	<iframe
	  name="googleFrame"
	  width="450"
	  height="250"
	  frameborder="0" style="border:0"
	  referrerpolicy="no-referrer-when-downgrade"
	  src="https://www.google.com/maps/embed/v1/streetview?key=${this.config.apiKey}&${locationParam}&heading=${heading}&pitch=10&fov=35"
	  allowfullscreen>
	</iframe>
      </body>
      </html>
    `;
  }

  async initialize(options?: {
    coordinates?: { lat: string; lng: string };
    pano?: string;
    heading?: string;
  }): Promise<void> {
    try {
      // Use provided coordinates or current coordinates
      const initCoords = options?.coordinates || this.currentCoordinates;
      this.currentCoordinates = initCoords;

      if (options?.pano) {
        console.log(
          `Initializing Google Maps service with pano ID: ${options.pano}${options.heading ? ` (heading: ${options.heading})` : ''}`
        );
      } else {
        console.log(
          `Initializing Google Maps service with coordinates: lat=${initCoords.lat}, lng=${initCoords.lng}`
        );
      }

      this.browser = await puppeteer.launch({
        headless: this.config.headless,
        args: ['--no-sandbox', '--disable-setuid-sandbox'], // Recommended for Docker/production
      });
      const pages = await this.browser.pages();
      await pages[0].close();
      this.page = await this.browser.newPage();

      await this.page.setContent(this.generateHtml(options), {
        waitUntil: 'networkidle0',
        timeout: this.config.pageLoadTimeout,
      });

      // Wait for the iframe element to be present in the DOM
      await this.page.waitForSelector('iframe[name=googleFrame]', {
        timeout: this.config.pageLoadTimeout,
      });

      const frames = this.page.frames();

      let retry = 0;
      const startTime = Date.now();
      while (retry < this.config.frameRetryMax) {
        if (this.frame) break;
        const foundFrame = frames.find((frame) =>
          frame.url().includes('google.com/maps')
        );
        this.frame = foundFrame || null;
        retry++;
        await new Promise((resolve) => {
          setTimeout(() => resolve(true), this.config.frameRetryDelay);
        });
      }

      if (!this.frame) {
        const elapsedTime = Date.now() - startTime;
        throw new Error(
          `Google Maps iframe failed to load after ${retry} retries (${elapsedTime}ms elapsed)`
        );
      }

      console.log(`Google Maps frame loaded after ${retry} retries`);
      await this.setDirections();

      if (options?.pano) {
        console.log(
          `Successfully initialized Google Maps service with pano ID: ${options.pano}`
        );
      } else {
        console.log(
          `Successfully initialized Google Maps service at coordinates: lat=${initCoords.lat}, lng=${initCoords.lng}`
        );
      }
    } catch (error) {
      console.error('Failed to initialize Google Maps service:', error);
      await this.terminate();
      throw error;
    }
  }

  async setDirections(): Promise<void> {
    try {
      if (!this.frame) {
        throw new Error('Google Maps iframe not initialized');
      }

      await this.frame.waitForSelector('path[pano]', {
        timeout: this.config.selectorTimeout,
      });
      const paths = await this.frame.$$('path[pano]');

      this.directions = await Promise.all(
        paths.map(async (path) => {
          return await path.evaluate((el) => {
            const pano = el.getAttribute('pano') || '';
            const label = el.getAttribute('aria-label') || '';

            // Extract arrow rotation from SVG transform
            // This rotation is RELATIVE to the current camera view
            // 0° = straight ahead, 90° = right, -90° = left, 180° = behind
            let heading: number | null = null;

            // Check the path element itself
            const transform = el.getAttribute('transform');
            if (transform) {
              const rotateMatch = transform.match(/rotate\(([-\d.]+)/);
              if (rotateMatch) {
                heading = parseFloat(rotateMatch[1]);
              }
            }

            // If not found, check parent elements
            if (heading === null) {
              let parent = el.parentElement;
              while (parent && parent.tagName.toLowerCase() !== 'svg') {
                const parentTransform = parent.getAttribute('transform');
                if (parentTransform) {
                  const rotateMatch = parentTransform.match(/rotate\(([-\d.]+)/);
                  if (rotateMatch) {
                    heading = parseFloat(rotateMatch[1]);
                    break;
                  }
                }
                parent = parent.parentElement;
              }
            }

            // Normalize to 0-360 range for consistency
            if (heading !== null) {
              heading = ((heading % 360) + 360) % 360;
            }

            return {
              pano,
              label,
              heading, // This is relative rotation: 0° = straight, 90° = right, etc.
            };
          });
        })
      );

      console.log('Extracted directions with relative rotations:',
        this.directions.map(d => ({
          pano: d.pano,
          label: d.label,
          heading: d.heading,
        }))
      );

      // Filter out "back" directions (heading around 180°)
      const forwardDirections = this.directions.filter(d => !this.isBackDirection(d.heading));

      // Detect dead end: only back direction(s) available
      this._isDeadEnd = forwardDirections.length === 0 && this.directions.length > 0;

      if (this._isDeadEnd) {
        console.log('Dead end detected - keeping back direction as only option');
      } else if (forwardDirections.length < this.directions.length) {
        console.log(`Filtered out ${this.directions.length - forwardDirections.length} back direction(s), keeping ${forwardDirections.length} forward direction(s)`);
        this.directions = forwardDirections;
      }
    } catch (error) {
      console.error('Failed to set directions:', error);
      throw new Error(
        `Failed to load Street View directions: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  private async getCurrentPanoHeading(): Promise<number> {
    try {
      if (!this.frame) {
        throw new Error('Google Maps iframe not initialized');
      }

      // Try to get heading from the iframe URL
      const heading = await this.frame.evaluate(() => {
        // @ts-expect-error - window is available in browser context
        const url = window.location.href;
        const headingMatch = url.match(/heading=([-\d.]+)/);
        return headingMatch ? parseFloat(headingMatch[1]) : 0;
      });

      return heading;
    } catch (error) {
      console.error('Failed to get current pano heading:', error);
      return 0;
    }
  }

  async getDirections(): Promise<Direction[]> {
    return this.directions;
  }

  async getCurrentPano(): Promise<string> {
    const data = await this.getCurrentPanoWithHeading();
    return data.pano;
  }

  async getCurrentPanoWithHeading(): Promise<{
    pano: string;
    heading: string;
  }> {
    try {
      if (!this.frame) {
        throw new Error('Google Maps iframe not initialized');
      }

      // Get the current pano ID and heading from the Google Maps iframe
      // This code runs in the browser context where window and document are available
      const currentData = await this.frame.evaluate(() => {
        // @ts-expect-error - window is available in browser context
        const url = window.location.href;

        // Try to get pano and heading from the URL first
        const panoMatch = url.match(/pano=([^&]+)/);
        const headingMatch = url.match(/heading=([^&]+)/);

        if (panoMatch) {
          return {
            pano: panoMatch[1],
            heading: headingMatch ? headingMatch[1] : '0',
          };
        }

        // If URL doesn't have pano, try to find it in the DOM
        // Look for any canvas or metadata elements that might contain the pano ID
        // @ts-expect-error - document is available in browser context
        const metaElements = document.querySelectorAll('[data-pano], [data-panoid]');
        for (const el of metaElements) {
          const panoId = el.getAttribute('data-pano') || el.getAttribute('data-panoid');
          if (panoId) {
            return { pano: panoId, heading: '0' };
          }
        }

        // Try to extract from any script or embedded data
        // @ts-expect-error - document is available in browser context
        const scripts = document.querySelectorAll('script');
        for (const script of scripts) {
          const match = script.textContent?.match(/"([A-Za-z0-9_-]{20,})"/);
          if (match) {
            // This might be a pano ID (they're typically 22 characters)
            const possiblePano = match[1];
            if (possiblePano.length >= 20) {
              return { pano: possiblePano, heading: '0' };
            }
          }
        }

        return null;
      });

      if (!currentData || !currentData.pano) {
        throw new Error('Could not determine current panorama from iframe');
      }

      return currentData;
    } catch (error) {
      console.error('Failed to get current pano with heading:', error);
      throw new Error(
        `Failed to get current panorama: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  async moveDirection(pano: string): Promise<{ pano: string; heading: string }> {
    try {
      if (!this.frame || !this.page) {
        throw new Error('Google Maps iframe not initialized');
      }

      // Get current camera heading and the relative rotation of the direction
      const currentHeading = await this.getCurrentPanoHeading();
      const direction = this.directions.find((d) => d.pano === pano);
      const relativeRotation = direction?.heading ?? null;

      console.log(
        `Clicking direction with pano: ${pano}, relative rotation: ${relativeRotation !== null ? relativeRotation : 'unknown'}°, current heading: ${currentHeading}°`
      );

      // Calculate new absolute heading for the camera
      // New heading = current heading + relative rotation
      let newHeading = 0;
      if (relativeRotation !== null) {
        newHeading = (currentHeading + relativeRotation) % 360;
        if (newHeading < 0) newHeading += 360;
      }

      // Get all current path pano IDs before clicking
      const oldPaths = await this.frame.$$eval('path[pano]', (paths) =>
        paths.map((p) => p.getAttribute('pano')).filter(Boolean)
      );

      console.log(`Current directions before clicking: ${oldPaths.join(', ')}`);

      await this.frame.waitForSelector(`path[pano="${pano}"]`, {
        timeout: this.config.selectorTimeout,
      });
      const path = await this.frame.$(`path[pano="${pano}"]`);

      if (!path) {
        throw new Error(`Direction with pano ${pano} not found`);
      }

      await path.click();

      // Wait for the Street View to navigate - the path elements should change
      // Poll until we see different path elements (new directions at new location)
      const maxWaitTime = 5000; // 5 seconds max
      const pollInterval = 300; // Check every 300ms
      const startTime = Date.now();

      while (Date.now() - startTime < maxWaitTime) {
        await new Promise((resolve) => setTimeout(resolve, pollInterval));

        try {
          // Get the new path elements
          if (!this.frame) {
            throw new Error('Frame is not initialized');
          }
          const newPaths = await this.frame.$$eval('path[pano]', (paths) =>
            paths.map((p) => p.getAttribute('pano')).filter(Boolean)
          );

          // Check if the clicked pano is no longer in the available directions
          // (meaning we've moved to it, so it's now our current location)
          if (!newPaths.includes(pano)) {
            console.log(
              `Navigation complete to ${pano}. New directions: ${newPaths.join(', ')}`
            );

            const heading = newHeading.toString();

            console.log(
              `Fixing iframe heading to ${heading}° (calculated from current ${currentHeading}° + relative ${relativeRotation}°)`
            );

            // IMPORTANT: Reload the iframe with the correct pano + heading
            // This ensures the camera is facing the right direction
            // So the next setDirections() call gets correct relative rotations
            await this.page.evaluate(
              (panoId, panoHeading, apiKey) => {
                // @ts-expect-error - document is available in browser context
                const iframe = document.querySelector(
                  'iframe[name=googleFrame]'
                );
                if (iframe) {
                  iframe.src = `https://www.google.com/maps/embed/v1/streetview?key=${apiKey}&pano=${panoId}&heading=${panoHeading}&pitch=10&fov=35`;
                }
              },
              pano,
              heading,
              this.config.apiKey
            );

            // Wait for iframe to reload with correct heading
            await new Promise((resolve) => setTimeout(resolve, 2000));

            // Refresh the frame reference after reload
            if (this.page) {
              const frames = this.page.frames();
              const foundFrame = frames.find((frame) =>
                frame.url().includes('google.com/maps')
              );
              this.frame = foundFrame || null;

              if (!this.frame) {
                console.warn('Failed to refresh frame reference after reload');
              }
            }

            console.log(`Iframe reloaded with pano ${pano} and heading ${heading}°`);

            // Return the pano we navigated to with the calculated absolute heading
            return { pano, heading };
          }
        } catch (error) {
          // Continue polling if we can't get paths yet
          console.log('Waiting for path elements to update...');
          continue;
        }
      }

      // If we get here, timeout occurred
      console.warn(
        `Navigation timeout: clicked pano ${pano} still appears in directions after ${maxWaitTime}ms`
      );

      // Still reload with correct heading even on timeout
      const heading = newHeading.toString();
      await this.page.evaluate(
        (panoId, panoHeading, apiKey) => {
          // @ts-expect-error - document is available in browser context
          const iframe = document.querySelector('iframe[name=googleFrame]');
          if (iframe) {
            iframe.src = `https://www.google.com/maps/embed/v1/streetview?key=${apiKey}&pano=${panoId}&heading=${panoHeading}&pitch=10&fov=35`;
          }
        },
        pano,
        heading,
        this.config.apiKey
      );

      await new Promise((resolve) => setTimeout(resolve, 2000));

      // Refresh the frame reference after reload
      if (this.page) {
        const frames = this.page.frames();
        const foundFrame = frames.find((frame) =>
          frame.url().includes('google.com/maps')
        );
        this.frame = foundFrame || null;
      }

      // Return the target pano with calculated heading
      return { pano, heading };
    } catch (error) {
      console.error(`Failed to move to direction ${pano}:`, error);
      throw new Error(
        `Failed to navigate to direction: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  async loadPano(
    pano: string,
    heading: string = '45'
  ): Promise<{ pano: string; heading: string }> {
    try {
      if (!this.frame || !this.page) {
        throw new Error('Google Maps service not initialized');
      }

      console.log(`Loading pano ID: ${pano} (heading: ${heading})`);

      // Navigate to pano ID by updating the iframe src
      // This code runs in browser context where document is available
      await this.page.evaluate(
        (panoId, panoHeading, apiKey) => {
          // @ts-expect-error - document is available in browser context
          const iframe = document.querySelector(
            'iframe[name=googleFrame]'
          );
          if (iframe) {
            iframe.src = `https://www.google.com/maps/embed/v1/streetview?key=${apiKey}&pano=${panoId}&heading=${panoHeading}&pitch=10&fov=35`;
          }
        },
        pano,
        heading,
        this.config.apiKey
      );

      // Wait for the frame to reload
      await new Promise((resolve) => setTimeout(resolve, 2000));

      // Refresh directions for new location
      await this.setDirections();

      console.log(`Successfully loaded pano ID: ${pano}`);

      return { pano, heading };
    } catch (error) {
      console.error(`Failed to load pano ID ${pano}:`, error);
      throw new Error(
        `Failed to load pano: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  async loadCoordinates(
    lat: string,
    lng: string
  ): Promise<{ pano: string; heading: string }> {
    try {
      if (!this.frame || !this.page) {
        throw new Error('Google Maps service not initialized');
      }

      console.log(`Loading coordinates: lat=${lat}, lng=${lng}`);

      // Update current coordinates
      this.currentCoordinates = { lat, lng };

      // Navigate to new coordinates by updating the iframe src
      // This code runs in browser context where document is available
      await this.page.evaluate(
        (newLat, newLng, apiKey) => {
          // @ts-expect-error - document is available in browser context
          const iframe = document.querySelector(
            'iframe[name=googleFrame]'
          );
          if (iframe) {
            iframe.src = `https://www.google.com/maps/embed/v1/streetview?key=${apiKey}&location=${newLat},${newLng}&heading=45&pitch=10&fov=35`;
          }
        },
        lat,
        lng,
        this.config.apiKey
      );

      // Wait for the frame to reload
      await new Promise((resolve) => setTimeout(resolve, 2000));

      // Refresh directions for new location
      await this.setDirections();

      // Get the pano ID for the new coordinates
      const panoData = await this.getCurrentPanoWithHeading();

      console.log(
        `Successfully loaded coordinates: lat=${lat}, lng=${lng}, pano=${panoData.pano}`
      );

      return panoData;
    } catch (error) {
      console.error(`Failed to load coordinates lat=${lat}, lng=${lng}:`, error);
      throw new Error(
        `Failed to load coordinates: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Teleport to a specific panorama (for ferry checkpoints)
   * @param panoId - Google Street View panorama ID
   * @param heading - Direction to face (0-360 degrees)
   */
  async teleportToPanorama(panoId: string, heading: number): Promise<void> {
    if (!this.page) {
      throw new Error('Google Maps page not initialized');
    }

    await this.page.evaluate(
      ({ panoId, heading }) => {
        // @ts-expect-error - window is available in browser context
        const url = new URL(window.location.href);
        url.searchParams.set('pano', panoId);
        url.searchParams.set('heading', heading.toString());
        // @ts-expect-error - window is available in browser context
        window.location.href = url.toString();
      },
      { panoId, heading }
    );

    // Wait for panorama to load
    await this.page.waitForNetworkIdle({ timeout: 2000 }).catch(() => {
      // Fallback if waitForNetworkIdle times out
    });
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Update internal state
    this.currentCoordinates = await this.extractCurrentCoordinates();

    // Refresh directions after teleport
    await this.setDirections();
  }

  async terminate(): Promise<void> {
    if (this.browser) await this.browser.close();
  }
}

export const googleMapService = (
  config: GoogleMapServiceConfig
): GoogleMapService => {
  return new GoogleMapService(config);
};
