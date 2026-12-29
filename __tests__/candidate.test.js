import apiClient from '../src/services/apiClient';
import {cropDoctorService} from '../src/services/cropDoctorService';

jest.mock('../src/services/apiClient', () => ({
  post: jest.fn().mockResolvedValue({data: {}}),
}));

test('only the explicitly selected scan requests candidate 01', async () => {
  const scan = {
    imageAsset: {uri: 'file:///leaf.jpg', type: 'image/jpeg', fileName: 'leaf.jpg'},
    plantType: 'Tomato',
    affectedPart: 'Leaf',
  };
  for (const options of [scan, {...scan, candidate: true}, scan]) {
    await cropDoctorService.analyzePlantImage(options);
  }
  const forms = apiClient.post.mock.calls.map(([, body]) =>
    Object.fromEntries(body.entries()),
  );
  expect(forms.map(form => form.model)).toEqual([undefined, 'candidate_01', undefined]);
  expect(forms[1].plant_type).toBe('Tomato');
});
