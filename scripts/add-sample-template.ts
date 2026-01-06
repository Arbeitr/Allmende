import 'dotenv/config'
import { getPayload } from 'payload'
import config from '../src/payload.config'

async function addSampleTemplate() {
  console.log('🎨 Adding sample Fabric.js template...')
  
  const payload = await getPayload({ config: await config })

  const template = await payload.create({
    collection: 'templates',
    data: {
      name: 'Event Invitation - Modern',
      description: 'A modern event invitation template with dynamic text areas, decorative shapes, and image placeholder. Perfect for corporate events, webinars, and product launches.',
      category: 'social-media',
      subcategory: 'Instagram Story',
      status: 'published',
      format: {
        width: 1080,
        height: 1920,
        preset: 'instagram-story',
        dpi: 72,
      },
      tags: [
        { tag: 'event' },
        { tag: 'invitation' },
        { tag: 'instagram-story' },
        { tag: 'modern' },
        { tag: 'corporate' },
      ],
      canvasData: {
        version: '6.0.0',
        objects: [
          // Background rectangle
          {
            type: 'rect',
            name: 'background',
            left: 0,
            top: 0,
            width: 1080,
            height: 1920,
            fill: '#1a1a2e',
            selectable: false,
            evented: false,
          },
          // Decorative gradient circle (top)
          {
            type: 'circle',
            name: 'deco-circle-top',
            left: -200,
            top: -300,
            radius: 400,
            fill: {
              type: 'radial',
              coords: { x1: 200, y1: 200, x2: 200, y2: 200, r1: 0, r2: 400 },
              colorStops: [
                { offset: 0, color: '#7C3AED' },
                { offset: 1, color: 'transparent' },
              ],
            },
            opacity: 0.6,
            selectable: false,
          },
          // Decorative gradient circle (bottom)
          {
            type: 'circle',
            name: 'deco-circle-bottom',
            left: 680,
            top: 1400,
            radius: 350,
            fill: {
              type: 'radial',
              coords: { x1: 175, y1: 175, x2: 175, y2: 175, r1: 0, r2: 350 },
              colorStops: [
                { offset: 0, color: '#0066CC' },
                { offset: 1, color: 'transparent' },
              ],
            },
            opacity: 0.5,
            selectable: false,
          },
          // Image placeholder rectangle
          {
            type: 'rect',
            name: 'image-placeholder',
            left: 90,
            top: 200,
            width: 900,
            height: 600,
            fill: '#2d2d44',
            rx: 20,
            ry: 20,
            stroke: '#444466',
            strokeWidth: 2,
          },
          // Image placeholder icon (camera)
          {
            type: 'textbox',
            name: 'image-placeholder-icon',
            left: 440,
            top: 440,
            width: 200,
            text: '📷',
            fontSize: 80,
            textAlign: 'center',
            selectable: false,
          },
          // Event type badge
          {
            type: 'rect',
            name: 'badge-bg',
            left: 90,
            top: 860,
            width: 200,
            height: 44,
            fill: '#7C3AED',
            rx: 22,
            ry: 22,
            selectable: false,
          },
          {
            type: 'textbox',
            name: 'event-type',
            left: 90,
            top: 868,
            width: 200,
            text: 'WEBINAR',
            fontFamily: 'Inter',
            fontSize: 18,
            fontWeight: '600',
            fill: '#FFFFFF',
            textAlign: 'center',
            charSpacing: 100,
          },
          // Main title
          {
            type: 'textbox',
            name: 'event-title',
            left: 90,
            top: 940,
            width: 900,
            text: 'Design Systems\nMasterclass 2026',
            fontFamily: 'Playfair Display',
            fontSize: 72,
            fontWeight: 'bold',
            fill: '#FFFFFF',
            lineHeight: 1.1,
          },
          // Subtitle / description
          {
            type: 'textbox',
            name: 'event-description',
            left: 90,
            top: 1140,
            width: 900,
            text: 'Join us for an exclusive deep-dive into building scalable design systems that empower teams.',
            fontFamily: 'Inter',
            fontSize: 28,
            fill: '#a0a0b8',
            lineHeight: 1.4,
          },
          // Divider line
          {
            type: 'line',
            name: 'divider',
            x1: 90,
            y1: 1320,
            x2: 990,
            y2: 1320,
            stroke: '#444466',
            strokeWidth: 2,
            selectable: false,
          },
          // Date section
          {
            type: 'textbox',
            name: 'date-label',
            left: 90,
            top: 1360,
            width: 200,
            text: 'DATE',
            fontFamily: 'Inter',
            fontSize: 14,
            fontWeight: '600',
            fill: '#7C3AED',
            charSpacing: 150,
          },
          {
            type: 'textbox',
            name: 'event-date',
            left: 90,
            top: 1390,
            width: 400,
            text: 'March 15, 2026',
            fontFamily: 'Inter',
            fontSize: 32,
            fontWeight: '500',
            fill: '#FFFFFF',
          },
          // Time section
          {
            type: 'textbox',
            name: 'time-label',
            left: 560,
            top: 1360,
            width: 200,
            text: 'TIME',
            fontFamily: 'Inter',
            fontSize: 14,
            fontWeight: '600',
            fill: '#7C3AED',
            charSpacing: 150,
          },
          {
            type: 'textbox',
            name: 'event-time',
            left: 560,
            top: 1390,
            width: 400,
            text: '2:00 PM EST',
            fontFamily: 'Inter',
            fontSize: 32,
            fontWeight: '500',
            fill: '#FFFFFF',
          },
          // CTA Button background
          {
            type: 'rect',
            name: 'cta-button-bg',
            left: 90,
            top: 1520,
            width: 900,
            height: 80,
            fill: '#0066CC',
            rx: 40,
            ry: 40,
          },
          // CTA Button text
          {
            type: 'textbox',
            name: 'cta-text',
            left: 90,
            top: 1545,
            width: 900,
            text: 'REGISTER NOW',
            fontFamily: 'Inter',
            fontSize: 24,
            fontWeight: '700',
            fill: '#FFFFFF',
            textAlign: 'center',
            charSpacing: 100,
          },
          // Footer / Website
          {
            type: 'textbox',
            name: 'website',
            left: 90,
            top: 1680,
            width: 900,
            text: 'www.yourcompany.com/events',
            fontFamily: 'Inter',
            fontSize: 20,
            fill: '#666680',
            textAlign: 'center',
          },
          // Logo placeholder
          {
            type: 'rect',
            name: 'logo-placeholder',
            left: 440,
            top: 1780,
            width: 200,
            height: 60,
            fill: '#2d2d44',
            rx: 8,
            ry: 8,
            stroke: '#444466',
            strokeWidth: 1,
          },
          {
            type: 'textbox',
            name: 'logo-text',
            left: 440,
            top: 1795,
            width: 200,
            text: 'YOUR LOGO',
            fontFamily: 'Inter',
            fontSize: 16,
            fontWeight: '600',
            fill: '#666680',
            textAlign: 'center',
          },
        ],
        background: '#1a1a2e',
      },
      editableElements: [
        {
          elementId: 'event-type',
          elementType: 'text',
          label: 'Event Type Badge',
          permissions: {
            canEditContent: true,
            canMove: false,
            canResize: false,
            canRotate: false,
            canChangeColor: false,
            canChangeFont: false,
          },
          constraints: {
            maxCharacters: 15,
          },
        },
        {
          elementId: 'event-title',
          elementType: 'text',
          label: 'Event Title',
          permissions: {
            canEditContent: true,
            canMove: false,
            canResize: false,
            canRotate: false,
            canChangeColor: false,
            canChangeFont: false,
          },
          constraints: {
            maxCharacters: 60,
          },
        },
        {
          elementId: 'event-description',
          elementType: 'text',
          label: 'Event Description',
          permissions: {
            canEditContent: true,
            canMove: false,
            canResize: false,
            canRotate: false,
            canChangeColor: false,
            canChangeFont: false,
          },
          constraints: {
            maxCharacters: 150,
          },
        },
        {
          elementId: 'event-date',
          elementType: 'text',
          label: 'Event Date',
          permissions: {
            canEditContent: true,
            canMove: false,
            canResize: false,
            canRotate: false,
            canChangeColor: false,
            canChangeFont: false,
          },
          constraints: {
            maxCharacters: 25,
          },
        },
        {
          elementId: 'event-time',
          elementType: 'text',
          label: 'Event Time',
          permissions: {
            canEditContent: true,
            canMove: false,
            canResize: false,
            canRotate: false,
            canChangeColor: false,
            canChangeFont: false,
          },
          constraints: {
            maxCharacters: 20,
          },
        },
        {
          elementId: 'cta-text',
          elementType: 'text',
          label: 'Call to Action',
          permissions: {
            canEditContent: true,
            canMove: false,
            canResize: false,
            canRotate: false,
            canChangeColor: false,
            canChangeFont: false,
          },
          constraints: {
            maxCharacters: 25,
          },
        },
        {
          elementId: 'website',
          elementType: 'text',
          label: 'Website URL',
          permissions: {
            canEditContent: true,
            canMove: false,
            canResize: false,
            canRotate: false,
            canChangeColor: false,
            canChangeFont: false,
          },
          constraints: {
            maxCharacters: 50,
          },
        },
        {
          elementId: 'image-placeholder',
          elementType: 'image',
          label: 'Event Image',
          permissions: {
            canEditContent: true,
            canMove: false,
            canResize: false,
            canRotate: false,
            canChangeColor: false,
            canChangeFont: false,
          },
          constraints: {
            aspectRatioLocked: true,
          },
        },
        {
          elementId: 'logo-placeholder',
          elementType: 'image',
          label: 'Company Logo',
          permissions: {
            canEditContent: true,
            canMove: false,
            canResize: false,
            canRotate: false,
            canChangeColor: false,
            canChangeFont: false,
          },
          constraints: {
            aspectRatioLocked: true,
          },
        },
      ],
      lockedElements: [
        { elementId: 'background', reason: 'Brand background color' },
        { elementId: 'deco-circle-top', reason: 'Decorative element' },
        { elementId: 'deco-circle-bottom', reason: 'Decorative element' },
        { elementId: 'badge-bg', reason: 'Badge styling' },
        { elementId: 'divider', reason: 'Layout element' },
        { elementId: 'cta-button-bg', reason: 'Button styling' },
        { elementId: 'date-label', reason: 'Label text' },
        { elementId: 'time-label', reason: 'Label text' },
        { elementId: 'image-placeholder-icon', reason: 'Placeholder icon' },
        { elementId: 'logo-text', reason: 'Placeholder text' },
      ],
    },
  })

  console.log('✅ Sample template created successfully!')
  console.log('')
  console.log(`  ID: ${template.id}`)
  console.log(`  Name: ${template.name}`)
  console.log(`  Category: ${template.category}`)
  console.log(`  Format: ${template.format?.width}×${template.format?.height}`)
  console.log('')
  console.log('You can view it at:')
  console.log(`  http://localhost:3000/admin/collections/templates/${template.id}`)
  
  process.exit(0)
}

addSampleTemplate().catch((error) => {
  console.error('Failed to create template:', error)
  process.exit(1)
})
