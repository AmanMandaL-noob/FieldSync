import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import { Log, Today } from '../src/screens';
import { useField } from '../src/field';
jest.mock('../src/field', () => ({ useField: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View }));
const save = jest.fn();
const navigation = { goBack: jest.fn(), navigate: jest.fn(), isFocused: () => true };
const props = { navigation };
beforeEach(() => {
  jest.clearAllMocks();
  jest
    .mocked(useField)
    .mockReturnValue({
      data: { today: [], waiting: 0, synced: 0, last: null },
      mode: 'mock',
      online: false,
      save,
    } as unknown as ReturnType<typeof useField>);
});
test('empty dashboard exposes offline status and opens the form', async () => {
  await render(<Today {...(props as unknown as React.ComponentProps<typeof Today>)} />);
  expect(screen.getByText('No visits yet.')).toBeTruthy();
  expect(screen.getByText(/safe on this device/)).toBeTruthy();
  await fireEvent.press(screen.getByText('New Visit'));
  expect(navigation.navigate).toHaveBeenCalledWith('Log');
});
test('validates required fields, preserves input on storage failure and returns after commit', async () => {
  await render(<Log {...(props as unknown as React.ComponentProps<typeof Log>)} />);
  const submit = () => fireEvent.press(screen.getByText('Save Visit'));
  await submit();
  expect(screen.getByText('Enter a shop name.')).toBeTruthy();
  expect(screen.getByText('Choose a visit outcome.')).toBeTruthy();
  expect(save).not.toHaveBeenCalled();
  await fireEvent.changeText(screen.getByLabelText('Shop name'), 'Test shop');
  await fireEvent.press(screen.getByText('Shop closed'));
  save.mockRejectedValueOnce(new Error('Disk full'));
  await submit();
  expect(screen.getByText(/Couldn’t save/)).toBeTruthy();
  expect(screen.getByDisplayValue('Test shop')).toBeTruthy();
  expect(navigation.goBack).not.toHaveBeenCalled();
  save.mockResolvedValueOnce(undefined);
  await submit();
  expect(save).toHaveBeenLastCalledWith({
    shop_name: 'Test shop',
    outcome: 'Shop closed',
    note: '',
  });
  expect(navigation.goBack).toHaveBeenCalledTimes(1);
});
