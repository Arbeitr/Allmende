# React Native Mobile App - Technical Architecture

## 1. Architecture Overview

### 1.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Mobile Apps (React Native)                │
│  ┌──────────────────┐              ┌──────────────────┐    │
│  │   iOS App        │              │  Android App     │    │
│  │  (Swift Bridge)  │              │ (Kotlin Bridge)  │    │
│  └────────┬─────────┘              └────────┬─────────┘    │
│           │                                 │               │
│           └─────────────┬───────────────────┘               │
│                         │                                   │
│           ┌─────────────▼────────────────┐                 │
│           │   React Native Core          │                 │
│           │  (JS Engine - Hermes)        │                 │
│           └─────────────┬────────────────┘                 │
│                         │                                   │
│        ┌────────────────┼────────────────┐                 │
│        │                │                │                 │
│   ┌────▼─────┐    ┌────▼─────┐    ┌────▼─────┐          │
│   │Navigation│    │   State  │    │   API    │          │
│   │  (RN Nav)│    │ (Zustand)│    │ (Axios)  │          │
│   └──────────┘    └──────────┘    └────┬─────┘          │
│                                         │                  │
└─────────────────────────────────────────┼──────────────────┘
                                          │
                                          │ HTTPS/REST
                                          │
┌─────────────────────────────────────────▼──────────────────┐
│                    Backend (Existing)                       │
│  ┌──────────────────────────────────────────────────────┐  │
│  │              Next.js 15 + Payload CMS                │  │
│  │  ┌─────────────┐  ┌──────────────┐  ┌────────────┐ │  │
│  │  │ REST API    │  │  better-auth │  │  GraphQL   │ │  │
│  │  │ (Payload)   │  │   Session    │  │ (Optional) │ │  │
│  │  └──────┬──────┘  └──────┬───────┘  └─────┬──────┘ │  │
│  └─────────┼────────────────┼────────────────┼────────┘  │
│            └────────────────┼────────────────┘            │
│                             │                             │
│                    ┌────────▼────────┐                    │
│                    │   PostgreSQL    │                    │
│                    │  (+ Media Files)│                    │
│                    └─────────────────┘                    │
└────────────────────────────────────────────────────────────┘
```

### 1.2 Module Architecture

```
mobile/
├── src/
│   ├── api/                    # API Layer
│   │   ├── client.ts          # Axios instance + interceptors
│   │   ├── auth.api.ts        # Authentication endpoints
│   │   ├── brands.api.ts      # Brand endpoints
│   │   ├── templates.api.ts   # Template endpoints
│   │   └── types.ts           # API request/response types
│   │
│   ├── store/                  # State Management
│   │   ├── authStore.ts       # User session state
│   │   ├── brandsStore.ts     # Brand data state
│   │   ├── templatesStore.ts  # Template state
│   │   └── uiStore.ts         # UI state (modals, loading)
│   │
│   ├── hooks/                  # Custom Hooks
│   │   ├── useAuth.ts         # Authentication logic
│   │   ├── useBrands.ts       # Brand data fetching
│   │   ├── useTemplates.ts    # Template data fetching
│   │   ├── useCache.ts        # Caching logic
│   │   └── useOffline.ts      # Offline detection
│   │
│   ├── navigation/             # Navigation
│   │   ├── RootNavigator.tsx  # Root navigation container
│   │   ├── AuthNavigator.tsx  # Auth stack (login, signup)
│   │   ├── MainNavigator.tsx  # Main tabs (brands, templates)
│   │   └── types.ts           # Navigation types
│   │
│   ├── screens/                # Screen Components
│   │   ├── auth/
│   │   │   ├── LoginScreen.tsx
│   │   │   ├── SignupScreen.tsx
│   │   │   └── ForgotPasswordScreen.tsx
│   │   ├── brand/
│   │   │   ├── BrandListScreen.tsx
│   │   │   ├── BrandDetailScreen.tsx
│   │   │   ├── ColorPalettesScreen.tsx
│   │   │   ├── TypographyScreen.tsx
│   │   │   ├── LogoGalleryScreen.tsx
│   │   │   └── GuidelinesScreen.tsx
│   │   ├── templates/
│   │   │   ├── TemplateListScreen.tsx
│   │   │   ├── TemplateDetailScreen.tsx
│   │   │   └── TemplateEditorScreen.tsx (Phase 2)
│   │   ├── creations/
│   │   │   ├── MyCreationsScreen.tsx
│   │   │   └── CreationDetailScreen.tsx
│   │   ├── assets/
│   │   │   └── AssetLibraryScreen.tsx
│   │   └── profile/
│   │       ├── ProfileScreen.tsx
│   │       └── SettingsScreen.tsx
│   │
│   ├── components/             # Reusable Components
│   │   ├── ui/                # Generic UI components
│   │   │   ├── Button.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── LoadingSpinner.tsx
│   │   │   └── ErrorBoundary.tsx
│   │   ├── brand/             # Brand-specific components
│   │   │   ├── ColorSwatch.tsx
│   │   │   ├── TypographyCard.tsx
│   │   │   └── LogoCard.tsx
│   │   ├── templates/         # Template components
│   │   │   ├── TemplateCard.tsx
│   │   │   ├── TemplateGrid.tsx
│   │   │   └── TemplateFilter.tsx
│   │   └── layouts/           # Layout components
│   │       ├── ScreenContainer.tsx
│   │       └── TabBar.tsx
│   │
│   ├── services/              # Business Logic
│   │   ├── auth.service.ts    # Auth business logic
│   │   ├── cache.service.ts   # Cache management
│   │   ├── download.service.ts # File downloads
│   │   ├── storage.service.ts  # Local storage (AsyncStorage)
│   │   └── analytics.service.ts # Analytics tracking
│   │
│   ├── utils/                 # Utility Functions
│   │   ├── formatting.ts      # Date, number formatting
│   │   ├── validation.ts      # Form validation
│   │   ├── constants.ts       # App constants
│   │   └── platform.ts        # Platform-specific helpers
│   │
│   ├── types/                 # TypeScript Types
│   │   ├── payload-types.ts   # Generated from web app
│   │   ├── api.types.ts       # API-specific types
│   │   └── navigation.types.ts # Navigation types
│   │
│   ├── theme/                 # Theming
│   │   ├── colors.ts          # Color palette
│   │   ├── typography.ts      # Font styles
│   │   ├── spacing.ts         # Spacing scale
│   │   └── index.ts           # Theme exports
│   │
│   └── App.tsx                # App entry point
│
├── android/                   # Android native code
├── ios/                       # iOS native code
├── __tests__/                 # Tests
├── package.json
├── tsconfig.json
└── metro.config.js
```

---

## 2. State Management Architecture

### 2.1 Zustand Store Structure

```typescript
// src/store/authStore.ts
import create from 'zustand'
import { persist } from 'zustand/middleware'
import AsyncStorage from '@react-native-async-storage/async-storage'
import type { User, Session } from '../types/payload-types'

interface AuthState {
  user: User | null
  session: Session | null
  isAuthenticated: boolean
  isLoading: boolean
  
  // Actions
  setUser: (user: User | null) => void
  setSession: (session: Session | null) => void
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  checkAuth: () => Promise<void>
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      session: null,
      isAuthenticated: false,
      isLoading: true,
      
      setUser: (user) => set({ user, isAuthenticated: !!user }),
      setSession: (session) => set({ session }),
      
      login: async (email, password) => {
        try {
          const response = await authApi.login(email, password)
          set({ 
            user: response.user, 
            session: response.session,
            isAuthenticated: true 
          })
        } catch (error) {
          throw error
        }
      },
      
      logout: async () => {
        await authApi.logout()
        set({ user: null, session: null, isAuthenticated: false })
      },
      
      checkAuth: async () => {
        try {
          const response = await authApi.getSession()
          if (response) {
            set({ user: response.user, session: response.session, isAuthenticated: true })
          }
        } catch (error) {
          set({ user: null, session: null, isAuthenticated: false })
        } finally {
          set({ isLoading: false })
        }
      },
    }),
    {
      name: 'auth-storage',
      getStorage: () => AsyncStorage,
      partialize: (state) => ({ 
        user: state.user, 
        session: state.session 
      }),
    }
  )
)
```

### 2.2 React Query Setup

```typescript
// src/api/client.ts
import { QueryClient } from '@tanstack/react-query'
import axios from 'axios'
import { useAuthStore } from '../store/authStore'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      cacheTime: 10 * 60 * 1000, // 10 minutes
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
})

// Axios instance with auth interceptor
export const apiClient = axios.create({
  baseURL: process.env.API_URL || 'http://localhost:3000/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Request interceptor: Add auth token
apiClient.interceptors.request.use(
  (config) => {
    const { session } = useAuthStore.getState()
    if (session?.token) {
      config.headers.Authorization = `Bearer ${session.token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor: Handle 401
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      const { logout } = useAuthStore.getState()
      await logout()
    }
    return Promise.reject(error)
  }
)
```

### 2.3 Data Fetching Hooks

```typescript
// src/hooks/useBrands.ts
import { useQuery } from '@tanstack/react-query'
import { brandsApi } from '../api/brands.api'

export function useBrands() {
  return useQuery({
    queryKey: ['brands'],
    queryFn: brandsApi.getAll,
    staleTime: 30 * 60 * 1000, // 30 minutes (brands don't change often)
  })
}

export function useBrand(id: string) {
  return useQuery({
    queryKey: ['brands', id],
    queryFn: () => brandsApi.getById(id),
    enabled: !!id,
    staleTime: 30 * 60 * 1000,
  })
}

// src/hooks/useTemplates.ts
import { useInfiniteQuery } from '@tanstack/react-query'
import { templatesApi } from '../api/templates.api'

export function useTemplates(filters?: TemplateFilters) {
  return useInfiniteQuery({
    queryKey: ['templates', filters],
    queryFn: ({ pageParam = 1 }) => 
      templatesApi.getAll({ ...filters, page: pageParam }),
    getNextPageParam: (lastPage) => 
      lastPage.hasNextPage ? lastPage.nextPage : undefined,
    staleTime: 10 * 60 * 1000, // 10 minutes
  })
}
```

---

## 3. Navigation Architecture

### 3.1 Navigation Structure

```typescript
// src/navigation/RootNavigator.tsx
import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { useAuthStore } from '../store/authStore'
import AuthNavigator from './AuthNavigator'
import MainNavigator from './MainNavigator'

const Stack = createNativeStackNavigator()

export default function RootNavigator() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const isLoading = useAuthStore((state) => state.isLoading)

  if (isLoading) {
    return <SplashScreen />
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {isAuthenticated ? (
          <Stack.Screen name="Main" component={MainNavigator} />
        ) : (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  )
}
```

### 3.2 Main Tab Navigation

```typescript
// src/navigation/MainNavigator.tsx
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import Icon from 'react-native-vector-icons/Ionicons'

const Tab = createBottomTabNavigator()

export default function MainNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          const icons = {
            Brands: focused ? 'business' : 'business-outline',
            Templates: focused ? 'grid' : 'grid-outline',
            Creations: focused ? 'folder' : 'folder-outline',
            Profile: focused ? 'person' : 'person-outline',
          }
          return <Icon name={icons[route.name]} size={size} color={color} />
        },
        tabBarActiveTintColor: '#0052CC',
        tabBarInactiveTintColor: 'gray',
      })}
    >
      <Tab.Screen name="Brands" component={BrandStack} />
      <Tab.Screen name="Templates" component={TemplateStack} />
      <Tab.Screen name="Creations" component={CreationsStack} />
      <Tab.Screen name="Profile" component={ProfileStack} />
    </Tab.Navigator>
  )
}
```

---

## 4. API Integration

### 4.1 API Service Pattern

```typescript
// src/api/brands.api.ts
import { apiClient } from './client'
import type { Brand, PaginatedResponse } from '../types/payload-types'

export const brandsApi = {
  getAll: async (): Promise<PaginatedResponse<Brand>> => {
    const response = await apiClient.get('/brands', {
      params: { limit: 100, depth: 1 }
    })
    return response.data
  },

  getById: async (id: string): Promise<Brand> => {
    const response = await apiClient.get(`/brands/${id}`, {
      params: { depth: 2 } // Include related collections
    })
    return response.data
  },

  getColorPalettes: async (brandId: string) => {
    const response = await apiClient.get('/color-palettes', {
      params: {
        where: { brand: { equals: brandId } },
        depth: 1,
      }
    })
    return response.data
  },

  getTypographySpecs: async (brandId: string) => {
    const response = await apiClient.get('/typography-specs', {
      params: {
        where: { brand: { equals: brandId } },
        depth: 1,
      }
    })
    return response.data
  },

  getLogoSets: async (brandId: string) => {
    const response = await apiClient.get('/logo-sets', {
      params: {
        where: { brand: { equals: brandId } },
        depth: 1,
      }
    })
    return response.data
  },
}
```

### 4.2 Templates API

```typescript
// src/api/templates.api.ts
import { apiClient } from './client'
import type { Template, TemplateFilters } from '../types/payload-types'

export const templatesApi = {
  getAll: async (filters: TemplateFilters = {}) => {
    const { category, search, page = 1, limit = 20 } = filters
    
    const where: any = { status: { equals: 'published' } }
    
    if (category && category !== 'all') {
      where.category = { equals: category }
    }
    
    if (search) {
      where.or = [
        { name: { contains: search } },
        { description: { contains: search } },
        { tags: { contains: search } },
      ]
    }
    
    const response = await apiClient.get('/templates', {
      params: { where, page, limit, depth: 1 }
    })
    
    return {
      docs: response.data.docs,
      totalDocs: response.data.totalDocs,
      page: response.data.page,
      totalPages: response.data.totalPages,
      hasNextPage: response.data.hasNextPage,
      nextPage: response.data.nextPage,
    }
  },

  getById: async (id: string): Promise<Template> => {
    const response = await apiClient.get(`/templates/${id}`, {
      params: { depth: 2 }
    })
    return response.data
  },
}
```

### 4.3 User Creations API

```typescript
// src/api/user-creations.api.ts
import { apiClient } from './client'
import type { UserCreation } from '../types/payload-types'

export const userCreationsApi = {
  getAll: async () => {
    const response = await apiClient.get('/user-creations', {
      params: { depth: 1, sort: '-createdAt' }
    })
    return response.data
  },

  create: async (data: Partial<UserCreation>) => {
    const response = await apiClient.post('/user-creations', data)
    return response.data
  },

  update: async (id: string, data: Partial<UserCreation>) => {
    const response = await apiClient.patch(`/user-creations/${id}`, data)
    return response.data
  },

  delete: async (id: string) => {
    await apiClient.delete(`/user-creations/${id}`)
  },
}
```

---

## 5. Component Architecture

### 5.1 Screen Component Pattern

```typescript
// src/screens/brand/BrandDetailScreen.tsx
import React from 'react'
import { ScrollView, View, StyleSheet } from 'react-native'
import { useRoute } from '@react-navigation/native'
import { useBrand } from '../../hooks/useBrands'
import { ScreenContainer } from '../../components/layouts/ScreenContainer'
import { LoadingSpinner } from '../../components/ui/LoadingSpinner'
import { ErrorMessage } from '../../components/ui/ErrorMessage'
import { BrandHeader } from '../../components/brand/BrandHeader'
import { BrandSection } from '../../components/brand/BrandSection'
import { ColorPaletteGrid } from '../../components/brand/ColorPaletteGrid'
import { TypographyList } from '../../components/brand/TypographyList'

export default function BrandDetailScreen() {
  const route = useRoute()
  const brandId = route.params?.id
  
  const { data: brand, isLoading, error } = useBrand(brandId)

  if (isLoading) return <LoadingSpinner />
  if (error) return <ErrorMessage message={error.message} />
  if (!brand) return <ErrorMessage message="Brand not found" />

  return (
    <ScreenContainer>
      <ScrollView style={styles.container}>
        <BrandHeader brand={brand} />
        
        <BrandSection title="Mission">
          <Text style={styles.text}>{brand.mission}</Text>
        </BrandSection>
        
        <BrandSection 
          title="Color Palettes" 
          onPress={() => navigation.navigate('ColorPalettes', { brandId })}
        >
          <ColorPaletteGrid brandId={brandId} preview />
        </BrandSection>
        
        <BrandSection 
          title="Typography"
          onPress={() => navigation.navigate('Typography', { brandId })}
        >
          <TypographyList brandId={brandId} preview />
        </BrandSection>
        
        <BrandSection 
          title="Logos"
          onPress={() => navigation.navigate('LogoGallery', { brandId })}
        >
          <LogoGalleryPreview brandId={brandId} />
        </BrandSection>
      </ScrollView>
    </ScreenContainer>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  text: {
    fontSize: 16,
    lineHeight: 24,
    color: '#333',
  },
})
```

### 5.2 Reusable Component Pattern

```typescript
// src/components/brand/ColorSwatch.tsx
import React from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import Clipboard from '@react-native-clipboard/clipboard'
import { showToast } from '../../utils/toast'

interface ColorSwatchProps {
  name: string
  hex: string
  rgb?: string
  usage?: string
  onPress?: () => void
}

export function ColorSwatch({ name, hex, rgb, usage, onPress }: ColorSwatchProps) {
  const copyToClipboard = () => {
    Clipboard.setString(hex)
    showToast('Copied to clipboard')
  }

  return (
    <TouchableOpacity 
      style={styles.container} 
      onPress={onPress || copyToClipboard}
    >
      <View style={[styles.swatch, { backgroundColor: hex }]} />
      <View style={styles.info}>
        <Text style={styles.name}>{name}</Text>
        <Text style={styles.hex}>{hex}</Text>
        {rgb && <Text style={styles.rgb}>{rgb}</Text>}
        {usage && <Text style={styles.usage}>{usage}</Text>}
      </View>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#fff',
    borderRadius: 8,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  swatch: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginRight: 12,
  },
  info: {
    flex: 1,
    justifyContent: 'center',
  },
  name: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  hex: {
    fontSize: 14,
    color: '#666',
    marginTop: 2,
  },
  rgb: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  usage: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    fontStyle: 'italic',
  },
})
```

---

## 6. Caching Strategy

### 6.1 Image Caching

```typescript
// src/services/cache.service.ts
import FastImage from 'react-native-fast-image'
import AsyncStorage from '@react-native-async-storage/async-storage'

export const CacheService = {
  // Preload images for offline access
  preloadImages: async (urls: string[]) => {
    await FastImage.preload(
      urls.map(url => ({
        uri: url,
        priority: FastImage.priority.high,
      }))
    )
  },

  // Cache template thumbnails
  cacheThumbnails: async (templates: Template[]) => {
    const urls = templates
      .map(t => t.thumbnail?.url)
      .filter(Boolean) as string[]
    
    await CacheService.preloadImages(urls)
    
    // Store template metadata
    await AsyncStorage.setItem(
      'cached_templates',
      JSON.stringify(templates.map(t => t.id))
    )
  },

  // Check if template is cached
  isTemplateCached: async (templateId: string): Promise<boolean> => {
    const cached = await AsyncStorage.getItem('cached_templates')
    if (!cached) return false
    const ids = JSON.parse(cached)
    return ids.includes(templateId)
  },

  // Clear cache
  clearCache: async () => {
    await FastImage.clearMemoryCache()
    await FastImage.clearDiskCache()
    await AsyncStorage.removeItem('cached_templates')
  },
}
```

### 6.2 Data Caching with React Query

```typescript
// src/hooks/useCache.ts
import { useQuery, useQueryClient } from '@tanstack/react-query'
import NetInfo from '@react-native-community/netinfo'

export function useOfflineFirst<T>(
  queryKey: string[],
  queryFn: () => Promise<T>,
  options = {}
) {
  const queryClient = useQueryClient()
  
  return useQuery({
    queryKey,
    queryFn: async () => {
      const netInfo = await NetInfo.fetch()
      
      if (!netInfo.isConnected) {
        // Return cached data if offline
        const cached = queryClient.getQueryData(queryKey)
        if (cached) return cached as T
        throw new Error('No internet connection and no cached data')
      }
      
      return queryFn()
    },
    staleTime: 30 * 60 * 1000, // 30 minutes
    cacheTime: 24 * 60 * 60 * 1000, // 24 hours
    ...options,
  })
}
```

---

## 7. Security Architecture

### 7.1 Secure Storage

```typescript
// src/services/storage.service.ts
import * as Keychain from 'react-native-keychain'
import AsyncStorage from '@react-native-async-storage/async-storage'

export const StorageService = {
  // Secure storage for sensitive data (tokens, credentials)
  async setSecure(key: string, value: string) {
    await Keychain.setGenericPassword(key, value, {
      service: `brand-platform.${key}`,
    })
  },

  async getSecure(key: string): Promise<string | null> {
    const credentials = await Keychain.getGenericPassword({
      service: `brand-platform.${key}`,
    })
    return credentials ? credentials.password : null
  },

  async deleteSecure(key: string) {
    await Keychain.resetGenericPassword({
      service: `brand-platform.${key}`,
    })
  },

  // Regular storage for non-sensitive data
  async set(key: string, value: any) {
    await AsyncStorage.setItem(key, JSON.stringify(value))
  },

  async get(key: string): Promise<any> {
    const value = await AsyncStorage.getItem(key)
    return value ? JSON.parse(value) : null
  },

  async delete(key: string) {
    await AsyncStorage.removeItem(key)
  },

  async clear() {
    await AsyncStorage.clear()
  },
}
```

### 7.2 API Security

```typescript
// src/api/client.ts
import { StorageService } from '../services/storage.service'

// Store session token securely
export async function storeAuthToken(token: string) {
  await StorageService.setSecure('auth_token', token)
}

// Retrieve session token
export async function getAuthToken(): Promise<string | null> {
  return await StorageService.getSecure('auth_token')
}

// Add token to request headers
apiClient.interceptors.request.use(async (config) => {
  const token = await getAuthToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})
```

---

## 8. Performance Optimization

### 8.1 List Performance

```typescript
// src/components/templates/TemplateGrid.tsx
import React, { useMemo } from 'react'
import { FlatList, Dimensions } from 'react-native'
import { TemplateCard } from './TemplateCard'

const WINDOW_WIDTH = Dimensions.get('window').width
const CARD_WIDTH = (WINDOW_WIDTH - 48) / 2 // 2 columns with padding
const NUM_COLUMNS = 2

export function TemplateGrid({ templates }) {
  const renderItem = useMemo(
    () => ({ item }) => (
      <TemplateCard 
        template={item} 
        width={CARD_WIDTH}
      />
    ),
    [CARD_WIDTH]
  )

  const keyExtractor = useMemo(
    () => (item) => item.id,
    []
  )

  return (
    <FlatList
      data={templates}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      numColumns={NUM_COLUMNS}
      // Performance optimizations
      removeClippedSubviews={true}
      maxToRenderPerBatch={10}
      updateCellsBatchingPeriod={50}
      initialNumToRender={10}
      windowSize={10}
      // Pagination
      onEndReached={loadMore}
      onEndReachedThreshold={0.5}
      ListFooterComponent={isLoading ? <LoadingSpinner /> : null}
    />
  )
}
```

### 8.2 Image Optimization

```typescript
// src/components/ui/OptimizedImage.tsx
import React from 'react'
import FastImage from 'react-native-fast-image'

interface OptimizedImageProps {
  uri: string
  width: number
  height: number
  resizeMode?: 'contain' | 'cover' | 'stretch' | 'center'
}

export function OptimizedImage({ uri, width, height, resizeMode = 'cover' }: OptimizedImageProps) {
  return (
    <FastImage
      source={{ 
        uri,
        priority: FastImage.priority.normal,
        cache: FastImage.cacheControl.immutable,
      }}
      style={{ width, height }}
      resizeMode={FastImage.resizeMode[resizeMode]}
    />
  )
}
```

---

## 9. Testing Strategy

### 9.1 Unit Tests (Jest)

```typescript
// src/hooks/__tests__/useAuth.test.ts
import { renderHook, act } from '@testing-library/react-hooks'
import { useAuthStore } from '../../store/authStore'

describe('useAuthStore', () => {
  it('should initialize with no user', () => {
    const { result } = renderHook(() => useAuthStore())
    expect(result.current.user).toBeNull()
    expect(result.current.isAuthenticated).toBe(false)
  })

  it('should set user on login', async () => {
    const { result } = renderHook(() => useAuthStore())
    
    await act(async () => {
      await result.current.login('test@example.com', 'password123')
    })

    expect(result.current.user).toBeDefined()
    expect(result.current.isAuthenticated).toBe(true)
  })

  it('should clear user on logout', async () => {
    const { result } = renderHook(() => useAuthStore())
    
    await act(async () => {
      await result.current.login('test@example.com', 'password123')
      await result.current.logout()
    })

    expect(result.current.user).toBeNull()
    expect(result.current.isAuthenticated).toBe(false)
  })
})
```

### 9.2 Component Tests

```typescript
// src/components/brand/__tests__/ColorSwatch.test.tsx
import React from 'react'
import { render, fireEvent } from '@testing-library/react-native'
import { ColorSwatch } from '../ColorSwatch'

describe('ColorSwatch', () => {
  const mockColor = {
    name: 'Brand Blue',
    hex: '#0052CC',
    rgb: 'RGB(0, 82, 204)',
    usage: 'Primary brand color',
  }

  it('renders correctly', () => {
    const { getByText } = render(<ColorSwatch {...mockColor} />)
    expect(getByText('Brand Blue')).toBeTruthy()
    expect(getByText('#0052CC')).toBeTruthy()
  })

  it('copies hex to clipboard on press', () => {
    const { getByText } = render(<ColorSwatch {...mockColor} />)
    fireEvent.press(getByText('Brand Blue'))
    // Assert clipboard contains hex value
  })
})
```

---

## 10. Deployment Configuration

### 10.1 Environment Configuration

```typescript
// src/config/env.ts
import { Platform } from 'react-native'

interface Config {
  API_URL: string
  ENVIRONMENT: 'development' | 'staging' | 'production'
  SENTRY_DSN?: string
  ANALYTICS_KEY?: string
}

const configs: Record<string, Config> = {
  development: {
    API_URL: Platform.select({
      ios: 'http://localhost:3000/api',
      android: 'http://10.0.2.2:3000/api', // Android emulator
    }),
    ENVIRONMENT: 'development',
  },
  staging: {
    API_URL: 'https://staging.brand-platform.com/api',
    ENVIRONMENT: 'staging',
    SENTRY_DSN: process.env.SENTRY_DSN_STAGING,
  },
  production: {
    API_URL: 'https://brand-platform.com/api',
    ENVIRONMENT: 'production',
    SENTRY_DSN: process.env.SENTRY_DSN_PRODUCTION,
    ANALYTICS_KEY: process.env.ANALYTICS_KEY,
  },
}

const env = process.env.ENVIRONMENT || 'development'
export default configs[env]
```

### 10.2 Build Configuration

```json
// app.json
{
  "expo": {
    "name": "Brand Platform",
    "slug": "brand-platform",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "splash": {
      "image": "./assets/splash.png",
      "resizeMode": "contain",
      "backgroundColor": "#ffffff"
    },
    "updates": {
      "fallbackToCacheTimeout": 0
    },
    "assetBundlePatterns": [
      "**/*"
    ],
    "ios": {
      "supportsTablet": true,
      "bundleIdentifier": "com.arbeitr.brandplatform",
      "buildNumber": "1"
    },
    "android": {
      "adaptiveIcon": {
        "foregroundImage": "./assets/adaptive-icon.png",
        "backgroundColor": "#FFFFFF"
      },
      "package": "com.arbeitr.brandplatform",
      "versionCode": 1
    },
    "web": {
      "favicon": "./assets/favicon.png"
    }
  }
}
```

---

## 11. Monitoring & Analytics

### 11.1 Error Tracking (Sentry)

```typescript
// src/services/monitoring.service.ts
import * as Sentry from '@sentry/react-native'
import config from '../config/env'

export const initMonitoring = () => {
  if (config.SENTRY_DSN) {
    Sentry.init({
      dsn: config.SENTRY_DSN,
      environment: config.ENVIRONMENT,
      enableAutoSessionTracking: true,
      tracesSampleRate: 0.2,
    })
  }
}

export const logError = (error: Error, context?: Record<string, any>) => {
  console.error(error)
  Sentry.captureException(error, { extra: context })
}
```

### 11.2 Analytics

```typescript
// src/services/analytics.service.ts
import analytics from '@react-native-firebase/analytics'

export const AnalyticsService = {
  logEvent: async (eventName: string, params?: Record<string, any>) => {
    await analytics().logEvent(eventName, params)
  },

  logScreenView: async (screenName: string) => {
    await analytics().logScreenView({ screen_name: screenName })
  },

  setUserProperties: async (properties: Record<string, any>) => {
    for (const [key, value] of Object.entries(properties)) {
      await analytics().setUserProperty(key, value)
    }
  },
}
```

---

**Document Version**: 1.0  
**Last Updated**: December 2024  
**Author**: Technical Architecture Team  
**Status**: Ready for Implementation
