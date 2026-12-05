/** How long a picture is held in the loading state at least, so that the state can be seen and a reader knows it was read. */
export const LOADING_HOLD_MS = 400

/**
 * Reads a picture's size in pixels by letting the browser decode it, on this device: nothing is sent anywhere.
 *
 * The well's intake calls it for every file that passed the first check; a file the browser cannot decode as a picture
 * rejects.
 *
 * @param url - The address the browser reads the picture from: a blob address of the file.
 * @returns The width and the height of the decoded picture, in pixels.
 * @throws When the browser cannot decode the address as a picture.
 *
 * @example
 * ```ts
 * const { width, height } = await measurePicture(URL.createObjectURL(file))
 * ```
 */
export async function measurePicture(
  url: string,
): Promise<{ readonly width: number; readonly height: number }> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = (): void => {
      resolve({ width: image.naturalWidth, height: image.naturalHeight })
    }
    image.onerror = (): void => {
      reject(new Error('The file is not a picture the browser can decode.'))
    }
    image.src = url
  })
}

/**
 * Waits for a time, so that the loading state is held for at least that long.
 *
 * @param milliseconds - How long to wait.
 * @returns A promise that settles after the time.
 *
 * @example
 * ```ts
 * await wait(LOADING_HOLD_MS)
 * ```
 */
export async function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds)
  })
}
