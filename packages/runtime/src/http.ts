import { Effect } from './effect.js';

/**
 * HTTP error types
 */
export interface HttpError {
  _tag: 'HttpError';
  status: number;
  statusText: string;
  message: string;
}

export interface NetworkError {
  _tag: 'NetworkError';
  message: string;
}

export type HttpRequestError = HttpError | NetworkError;

/**
 * HTTP request options
 */
export interface HttpOptions {
  headers?: Record<string, string>;
  body?: unknown;
  timeout?: number;
}

/**
 * HTTP response
 */
export interface HttpResponse<T = unknown> {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  data: T;
}

/**
 * HTTP effect service
 * Provides effectful HTTP operations
 */
export const Http = {
  /**
   * Make a GET request
   */
  get<T = unknown>(
    url: string,
    options?: HttpOptions
  ): Effect<HttpResponse<T>, HttpRequestError> {
    return makeRequest<T>('GET', url, options);
  },

  /**
   * Make a POST request
   */
  post<T = unknown>(
    url: string,
    body?: unknown,
    options?: HttpOptions
  ): Effect<HttpResponse<T>, HttpRequestError> {
    return makeRequest<T>('POST', url, { ...options, body });
  },

  /**
   * Make a PUT request
   */
  put<T = unknown>(
    url: string,
    body?: unknown,
    options?: HttpOptions
  ): Effect<HttpResponse<T>, HttpRequestError> {
    return makeRequest<T>('PUT', url, { ...options, body });
  },

  /**
   * Make a PATCH request
   */
  patch<T = unknown>(
    url: string,
    body?: unknown,
    options?: HttpOptions
  ): Effect<HttpResponse<T>, HttpRequestError> {
    return makeRequest<T>('PATCH', url, { ...options, body });
  },

  /**
   * Make a DELETE request
   */
  delete<T = unknown>(
    url: string,
    options?: HttpOptions
  ): Effect<HttpResponse<T>, HttpRequestError> {
    return makeRequest<T>('DELETE', url, options);
  },

  /**
   * Make a HEAD request
   */
  head(
    url: string,
    options?: HttpOptions
  ): Effect<HttpResponse<void>, HttpRequestError> {
    return makeRequest<void>('HEAD', url, options);
  },

  /**
   * Make a request with any method
   */
  request<T = unknown>(
    method: string,
    url: string,
    options?: HttpOptions
  ): Effect<HttpResponse<T>, HttpRequestError> {
    return makeRequest<T>(method, url, options);
  },
};

/**
 * Internal function to make HTTP requests
 */
function makeRequest<T>(
  method: string,
  url: string,
  options?: HttpOptions
): Effect<HttpResponse<T>, HttpRequestError> {
  return Effect.fromPromise<HttpResponse<T>, HttpRequestError>(
    async () => {
      const controller = new AbortController();
      let timeoutId: ReturnType<typeof setTimeout> | undefined;

      if (options?.timeout) {
        timeoutId = setTimeout(() => controller.abort(), options.timeout);
      }

      try {
        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
          ...options?.headers,
        };

        const fetchOptions: RequestInit = {
          method,
          headers,
          signal: controller.signal,
        };

        if (options?.body !== undefined && method !== 'GET' && method !== 'HEAD') {
          fetchOptions.body = JSON.stringify(options.body);
        }

        const response = await fetch(url, fetchOptions);

        if (timeoutId) {
          clearTimeout(timeoutId);
        }

        // Parse response headers
        const responseHeaders: Record<string, string> = {};
        response.headers.forEach((value, key) => {
          responseHeaders[key] = value;
        });

        // Parse response body
        let data: T;
        const contentType = response.headers.get('content-type');

        if (contentType?.includes('application/json')) {
          data = (await response.json()) as T;
        } else if (contentType?.includes('text/')) {
          data = (await response.text()) as T;
        } else {
          data = (await response.blob()) as T;
        }

        if (!response.ok) {
          throw {
            _tag: 'HttpError' as const,
            status: response.status,
            statusText: response.statusText,
            message: `HTTP ${response.status}: ${response.statusText}`,
          };
        }

        return {
          status: response.status,
          statusText: response.statusText,
          headers: responseHeaders,
          data,
        };
      } catch (error) {
        if (timeoutId) {
          clearTimeout(timeoutId);
        }

        if (error && typeof error === 'object' && '_tag' in error) {
          throw error;
        }

        if (error instanceof Error) {
          if (error.name === 'AbortError') {
            throw {
              _tag: 'NetworkError' as const,
              message: 'Request timed out',
            };
          }
          throw {
            _tag: 'NetworkError' as const,
            message: error.message,
          };
        }

        throw {
          _tag: 'NetworkError' as const,
          message: 'Unknown network error',
        };
      }
    },
    (e) => e as HttpRequestError
  );
}

/**
 * HTTP client service interface for dependency injection
 */
export interface HttpClient {
  request<T>(
    method: string,
    url: string,
    options?: HttpOptions
  ): Effect<HttpResponse<T>, HttpRequestError>;
}

/**
 * Default HTTP client implementation
 */
export const DefaultHttpClient: HttpClient = {
  request: <T>(method: string, url: string, options?: HttpOptions) =>
    makeRequest<T>(method, url, options),
};
