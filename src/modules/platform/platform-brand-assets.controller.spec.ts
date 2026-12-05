import { PlatformBrandAssetsController } from './platform-brand-assets.controller';
import { createPublicMediaUrl, parsePublicMediaToken } from '../media/public-media-url.util';

describe('Platform brand assets', () => {
  it('uploads through the existing validated image storage without publishing a policy', async () => {
    const key = 'brand-assets/00000000-0000-4000-8000-000000000001.png';
    const storage = { uploadBrandAsset: jest.fn().mockResolvedValue({ key, url: createPublicMediaUrl(key) }) };
    const controller = new PlatformBrandAssetsController(storage as never);
    const file = { buffer: Buffer.from('test'), size: 4, mimetype: 'image/png' };
    await expect(controller.upload(file)).resolves.toEqual({ url: createPublicMediaUrl(key) });
    expect(storage.uploadBrandAsset).toHaveBeenCalledWith(file);
    expect(parsePublicMediaToken(Buffer.from(key).toString('base64url'))).toBe(key);
    expect(parsePublicMediaToken(Buffer.from('brand-assets/../secret.png').toString('base64url'))).toBeNull();
  });
  it('rejects missing files', async () => {
    const storage = { uploadBrandAsset: jest.fn() };
    await expect(new PlatformBrandAssetsController(storage as never).upload()).rejects.toThrow('Image file is required');
    expect(storage.uploadBrandAsset).not.toHaveBeenCalled();
  });
});
