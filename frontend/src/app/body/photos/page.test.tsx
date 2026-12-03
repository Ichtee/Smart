import { beforeEach, describe, expect, test, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SWRConfig } from 'swr';
import BodyPhotosPage from './page';
import { apiFetch } from '@/utils/api';
import { postAi, resizeImage } from '@/utils/ai';
import { fetcher } from '@/hooks/useApi';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => '/body/photos' }));
vi.mock('@/components/Sidebar', () => ({ default: () => <aside /> }));
vi.mock('@/hooks/useApi', () => ({
  fetcher: vi.fn(),
  useProfile: () => ({ profile: undefined }),
  isUnauthorizedError: (e: unknown) => (e as { status?: number } | null)?.status === 401,
}));
vi.mock('@/utils/api', async (importOriginal) => ({ ...(await importOriginal<typeof import('@/utils/api')>()), apiFetch: vi.fn() }));
vi.mock('@/utils/ai', () => ({ postAi: vi.fn(), resizeImage: vi.fn() }));
vi.mock('@/utils/imgbb', () => ({ uploadToImgbb: vi.fn(async (d: string) => ({ url: `https://i.ibb.co/${d}.jpg`, thumb: `https://i.ibb.co/t-${d}.jpg` })) }));

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const photo = (id: string, date: string, extra = {}) => ({ id, date, note: '', thumb: `thumb-${id}`, review: '', ...extra });

let list: ReturnType<typeof photo>[];
const setup = async () => {
  vi.mocked(fetcher).mockImplementation(async (path: string) => {
    if (path === '/api/body-photos') return list;
    const id = path.split('/').pop();
    return { ...list.find(p => p.id === id), image: `full-${id}` };
  });
  const user = userEvent.setup({ delay: null });
  render(<SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}><BodyPhotosPage /></SWRConfig>);
  await screen.findByRole('heading', { level: 1, name: 'Cơ thể' });
  return user;
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('confirm', vi.fn(() => true));
  list = [photo('b', '2026-06-01', { note: 'Tuần 4', review: 'Eo gọn hơn.' }), photo('a', '2026-05-01')];
});

describe('progress photos', () => {
  test('the newest photo is shown full size with its note and review', async () => {
    await setup();
    await waitFor(() => expect(screen.getByAltText('Ảnh tiến độ ngày 01/06/2026')).toHaveAttribute('src', 'full-b'));
    expect(screen.getByText('Tuần 4')).toBeInTheDocument();
    expect(screen.getByText('Eo gọn hơn.')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Nhật ký ảnh (2)' })).toBeInTheDocument();
  });

  test('both the camera and the device gallery are offered', async () => {
    await setup();
    const camera = screen.getByLabelText(/Chụp ảnh/) as HTMLInputElement;
    const gallery = screen.getByLabelText(/Chọn từ thiết bị/) as HTMLInputElement;
    expect(camera).toHaveAttribute('capture');
    expect(gallery).not.toHaveAttribute('capture');
  });

  test('a picked photo is uploaded to ImgBB and saved with its date, note and links', async () => {
    vi.mocked(resizeImage).mockImplementation(async (_f, side) => `img-${side}`);
    vi.mocked(apiFetch).mockResolvedValue(json(photo('c', '2026-06-10'), 201));
    const user = await setup();
    await user.upload(screen.getByLabelText(/Chọn từ thiết bị/), new File(['x'], 'a.jpg', { type: 'image/jpeg' }));
    await user.type(screen.getByLabelText(/Nhật ký/), 'Mới');
    await user.click(screen.getByRole('button', { name: 'Lưu ảnh' }));
    await waitFor(() => expect(apiFetch).toHaveBeenCalled());
    const [path, init] = vi.mocked(apiFetch).mock.calls[0];
    expect(path).toBe('/api/body-photos');
    expect(JSON.parse(String(init?.body))).toMatchObject({ note: 'Mới', image: 'https://i.ibb.co/img-1024.jpg', thumb: 'https://i.ibb.co/t-img-1024.jpg' });
  });

  test('AI review is requested on click and shown', async () => {
    vi.mocked(postAi).mockResolvedValue({ review: 'Vai rộng hơn.' });
    const user = await setup();
    await user.click(await screen.findByRole('button', { name: 'Ảnh ngày 01/05/2026' }));
    await user.click(screen.getByRole('button', { name: 'AI nhận xét' }));
    expect(postAi).toHaveBeenCalledWith('/api/ai/body-photo/a', {});
    expect(await screen.findByText('Vai rộng hơn.')).toBeInTheDocument();
  });

  test('a photo is deleted after confirmation', async () => {
    vi.mocked(apiFetch).mockResolvedValue(json({}));
    const user = await setup();
    await user.click(await screen.findByRole('button', { name: 'Xóa ảnh ngày 2026-06-01' }));
    expect(confirm).toHaveBeenCalledWith('Xóa ảnh ngày 01/06/2026?');
    expect(apiFetch).toHaveBeenCalledWith('/api/body-photos/b', { method: 'DELETE' });
  });

  test('empty diary', async () => {
    list = [];
    await setup();
    expect(await screen.findByText('Chưa có ảnh nào')).toBeInTheDocument();
  });
});
