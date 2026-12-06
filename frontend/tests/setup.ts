const mockSecureStoreMap = new Map<string, string>();

export function __resetSecureStoreMock(): void {
  mockSecureStoreMap.clear();
}

export function __getSecureStoreMap(): Map<string, string> {
  return mockSecureStoreMap;
}

jest.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: "WHEN_UNLOCKED_THIS_DEVICE_ONLY",
  getItemAsync: jest.fn(async (key: string) => mockSecureStoreMap.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockSecureStoreMap.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockSecureStoreMap.delete(key);
  }),
}));

jest.mock("expo-web-browser", () => ({
  maybeCompleteAuthSession: jest.fn(),
  openAuthSessionAsync: jest.fn(),
}));

jest.mock("expo-splash-screen", () => ({
  preventAutoHideAsync: jest.fn(async () => true),
  hideAsync: jest.fn(async () => true),
}));

jest.mock("expo-linking", () => ({
  createURL: jest.fn((path: string) => `healthtrack://${path}`),
  parse: jest.fn((url: string) => {
    const parsed = new URL(url);
    const queryParams: Record<string, string> = {};
    parsed.searchParams.forEach((v, k) => {
      queryParams[k] = v;
    });
    return { queryParams };
  }),
}));

jest.mock("@expo/vector-icons", () => {
  const React = require("react");
  const { Text } = require("react-native");
  return {
    Ionicons: ({ name }: { name: string }) => React.createElement(Text, null, name),
  };
});

jest.mock("expo-router", () => {
  const React = require("react");
  const { Text } = require("react-native");
  const mockRouter = {
    back: jest.fn(),
    canGoBack: jest.fn(() => false),
    replace: jest.fn(),
    push: jest.fn(),
  };
  return {
    Link: ({ children }: { children: React.ReactNode }) =>
      React.createElement(Text, null, children),
    Redirect: () => null,
    Tabs: Object.assign(
      ({ children }: { children: React.ReactNode }) => React.createElement(Text, null, children),
      { Screen: () => null }
    ),
    Stack: Object.assign(
      ({ children }: { children: React.ReactNode }) => React.createElement(Text, null, children),
      { Screen: () => null }
    ),
    useLocalSearchParams: jest.fn(() => ({})),
    useRouter: jest.fn(() => mockRouter),
    useFocusEffect: (effect: () => void | (() => void)) => {
      React.useEffect(() => effect(), [effect]);
    },
  };
});
