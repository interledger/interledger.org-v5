import type { Schema, Struct } from '@strapi/strapi'

export interface BlocksAgenda extends Struct.ComponentSchema {
  collectionName: 'components_blocks_agendas'
  info: {
    description: 'A schedule with an optional intro, an optional day heading and at least two agenda items'
    displayName: 'Agenda'
    icon: 'calendar'
  }
  attributes: {
    heading: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'defaultMarkdown'
        }
      > &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    intro: Schema.Attribute.Component<'shared.block-intro', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    items: Schema.Attribute.Component<'blocks.agenda-item', true> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.SetMinMax<
        {
          min: 2
        },
        number
      >
  }
}

export interface BlocksAgendaItem extends Struct.ComponentSchema {
  collectionName: 'components_blocks_agenda_items'
  info: {
    description: 'A scheduled activity with its time and supporting information'
    displayName: 'Agenda Item'
    icon: 'clock'
  }
  attributes: {
    activity: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    additionalInfo: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'defaultMarkdown'
        }
      > &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    time: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksBlockquote extends Struct.ComponentSchema {
  collectionName: 'components_blocks_blockquotes'
  info: {
    description: 'A styled blockquote with optional attribution'
    displayName: 'Blockquote'
    icon: 'quote'
  }
  attributes: {
    intro: Schema.Attribute.Component<'shared.block-intro', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    quote: Schema.Attribute.Text & Schema.Attribute.Required
    source: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'defaultMarkdown'
        }
      >
  }
}

export interface BlocksCalloutText extends Struct.ComponentSchema {
  collectionName: 'components_blocks_callout_texts'
  info: {
    description: 'Highlighted text block with larger font size for emphasis'
    displayName: 'Callout Text'
    icon: 'megaphone'
  }
  attributes: {
    content: Schema.Attribute.RichText &
      Schema.Attribute.Required &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'defaultMarkdown'
        }
      >
  }
}

export interface BlocksCardGrid extends Struct.ComponentSchema {
  collectionName: 'components_blocks_card_grids'
  info: {
    description: 'Unified grid for card variants. Equal-height CSS grid with 1/2/3 columns.'
    displayName: 'Card Grid'
    icon: 'grid'
  }
  attributes: {
    ariaLabel: Schema.Attribute.String & Schema.Attribute.Required
    columns: Schema.Attribute.Enumeration<['One', 'Two', 'Three']> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: false
        }
      }> &
      Schema.Attribute.DefaultTo<'Three'>
    infoCards: Schema.Attribute.Component<'blocks.info-card', true>
    intro: Schema.Attribute.Component<'shared.block-intro', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    navigationCards: Schema.Attribute.Component<'blocks.navigation-card', true>
    resourceCards: Schema.Attribute.Component<'blocks.resource-card', true>
    titleCards: Schema.Attribute.Component<'blocks.title-card', true>
    variant: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.CustomField<'plugin::card-variant-picker.card-variant'> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: false
        }
      }> &
      Schema.Attribute.DefaultTo<'Info'>
  }
}

export interface BlocksCarousel extends Struct.ComponentSchema {
  collectionName: 'components_blocks_carousels'
  info: {
    description: 'Partner logo carousel (image + per-logo alt). After changing the logos field shape, rehydrate existing rows with sync:mdx via workflow_dispatch \u2014 a normal cms rebuild does not re-sync content.'
    displayName: 'Logo Carousel'
    icon: 'images'
  }
  attributes: {
    accessibilityLabel: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    intro: Schema.Attribute.Component<'shared.block-intro', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    logos: Schema.Attribute.Component<'blocks.carousel-logo', true> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.SetMinMax<
        {
          min: 1
        },
        number
      >
  }
}

export interface BlocksCarouselLogo extends Struct.ComponentSchema {
  collectionName: 'components_blocks_carousel_logos'
  info: {
    description: 'Single logo for the Logo Carousel: image plus alternative text'
    displayName: 'Carousel Logo'
    icon: 'picture'
  }
  attributes: {
    alternativeText: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    image: Schema.Attribute.Media<'images'> & Schema.Attribute.Required
  }
}

export interface BlocksCodeBlock extends Struct.ComponentSchema {
  collectionName: 'components_blocks_code_blocks'
  info: {
    description: 'Syntax-highlighted code snippet with optional title and copy button'
    displayName: 'Code Block'
    icon: 'code'
  }
  attributes: {
    code: Schema.Attribute.Text &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    language: Schema.Attribute.Enumeration<
      [
        'javascript',
        'typescript',
        'jsx',
        'tsx',
        'html',
        'css',
        'bash',
        'json',
        'yaml',
        'python',
        'rust',
        'go',
        'sql',
        'markdown',
        'php',
        'java',
        'ini',
        'graphql',
        'http',
        'nginx',
        'xml',
        'webidl',
        'text'
      ]
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'javascript'>
    title: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksCtaButtons extends Struct.ComponentSchema {
  collectionName: 'components_blocks_cta_buttons'
  info: {
    description: 'One call-to-action button, or two side by side. On mobile they stack and go full width.'
    displayName: 'CTA Buttons'
    icon: 'cursor'
  }
  attributes: {
    buttons: Schema.Attribute.Component<'shared.cta-button', true> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.SetMinMax<
        {
          max: 2
          min: 1
        },
        number
      >
    intro: Schema.Attribute.Component<'shared.block-intro', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksCtaStrip extends Struct.ComponentSchema {
  collectionName: 'components_blocks_cta_strips'
  info: {
    description: 'Call-to-action strip with an optional heading, optional description, a required primary CTA, and an optional secondary CTA. Purple by default; green uses the pistachio background.'
    displayName: 'CTA Strip'
    icon: 'cursor'
  }
  attributes: {
    color: Schema.Attribute.Enumeration<['purple', 'green']> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<'purple'>
    description: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'basicMarkdownPreset'
        }
      > &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    heading: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    intro: Schema.Attribute.Component<'shared.block-intro', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    primaryButtonDocument: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
    primaryButtonExternal: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
    primaryButtonLink: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    primaryButtonText: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    secondaryButtonDocument: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
    secondaryButtonExternal: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
    secondaryButtonLink: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    secondaryButtonText: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksDonationCard extends Struct.ComponentSchema {
  collectionName: 'components_blocks_donation_cards_items'
  info: {
    description: 'One giving tier: gift size, seats, benefits, and a single call to action.'
    displayName: 'Donation Card'
    icon: 'heart'
  }
  attributes: {
    amount: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    benefits: Schema.Attribute.Text &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    benefitsLabel: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    ctaDocument: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
    ctaExternal: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
    ctaLink: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    ctaText: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    heading: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    seats: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    summary: Schema.Attribute.Text &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksDonationCards extends Struct.ComponentSchema {
  collectionName: 'components_blocks_donation_cards'
  info: {
    description: 'Row of giving tiers. Only on a Fundraising Page. That template loads the Fundraise Up script, so a card CTA can point at an Element ID.'
    displayName: 'Donation Cards'
    icon: 'heart'
  }
  attributes: {
    ariaLabel: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    cards: Schema.Attribute.Component<'blocks.donation-card', true> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksEventCard extends Struct.ComponentSchema {
  collectionName: 'components_blocks_event_cards'
  info: {
    description: 'Full-width event details card with When and Where columns, and an optional Apply column. Use one at a time \u2014 there is no grid.'
    displayName: 'Event Card'
    icon: 'calendar'
  }
  attributes: {
    apply: Schema.Attribute.Component<'blocks.event-card-apply', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    intro: Schema.Attribute.Component<'shared.block-intro', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    when: Schema.Attribute.Component<'blocks.event-card-when', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    where: Schema.Attribute.Component<'blocks.event-card-where', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksEventCardApply extends Struct.ComponentSchema {
  collectionName: 'components_blocks_event_card_applies'
  info: {
    description: 'Application, registration, or interest actions (primary CTA required; title and text optional)'
    displayName: 'Event Card \u2014 Apply'
    icon: 'cursor'
  }
  attributes: {
    primaryCta: Schema.Attribute.Component<'shared.primary-cta-link', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    text: Schema.Attribute.Text &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    title: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksEventCardWhen extends Struct.ComponentSchema {
  collectionName: 'components_blocks_event_card_whens'
  info: {
    description: 'When an event is taking place (title required; text, date, and time optional)'
    displayName: 'Event Card \u2014 When'
    icon: 'calendar'
  }
  attributes: {
    date: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    text: Schema.Attribute.Text &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    time: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    title: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksEventCardWhere extends Struct.ComponentSchema {
  collectionName: 'components_blocks_event_card_wheres'
  info: {
    description: 'Where an event is taking place (title required; text and location optional)'
    displayName: 'Event Card \u2014 Where'
    icon: 'pinMap'
  }
  attributes: {
    location: Schema.Attribute.Text &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    text: Schema.Attribute.Text &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    title: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksFaq extends Struct.ComponentSchema {
  collectionName: 'components_blocks_faqs'
  info: {
    displayName: 'FAQ'
    icon: 'question'
  }
  attributes: {
    ctaDocument: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
    ctaExternal: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
    ctaLink: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    ctaText: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    intro: Schema.Attribute.Component<'shared.block-intro', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    items: Schema.Attribute.Component<'blocks.faq-item', true> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.SetMinMax<
        {
          min: 1
        },
        number
      >
  }
}

export interface BlocksFaqItem extends Struct.ComponentSchema {
  collectionName: 'components_blocks_faq_items'
  info: {
    displayName: 'FAQ Item'
    icon: 'question-circle'
  }
  attributes: {
    answer: Schema.Attribute.RichText &
      Schema.Attribute.Required &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'basicMarkdownPreset'
        }
      > &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    question: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksFaqSection extends Struct.ComponentSchema {
  collectionName: 'components_blocks_faq_sections'
  info: {
    displayName: 'FAQ Section'
    icon: 'question'
  }
  attributes: {
    heading: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    items: Schema.Attribute.Component<'blocks.faq-item', true> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.SetMinMax<
        {
          min: 1
        },
        number
      >
  }
}

export interface BlocksGrantFaqItem extends Struct.ComponentSchema {
  collectionName: 'components_blocks_grant_faq_items'
  info: {
    displayName: 'Grant FAQ Item'
    icon: 'question-circle'
  }
  attributes: {
    answer: Schema.Attribute.RichText &
      Schema.Attribute.Required &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'basicMarkdownPreset'
        }
      > &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    question: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksGrantFaqSection extends Struct.ComponentSchema {
  collectionName: 'components_blocks_grant_faq_sections'
  info: {
    displayName: 'Grant FAQ Section'
    icon: 'question'
  }
  attributes: {
    ctaDocument: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
    ctaExternal: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
    ctaLink: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    ctaText: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    description: Schema.Attribute.Text &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    items: Schema.Attribute.Component<'blocks.grant-faq-item', true> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.SetMinMax<
        {
          min: 2
        },
        number
      >
    subtitle: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    title: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksHackathonAnimation extends Struct.ComponentSchema {
  collectionName: 'components_blocks_hackathon_animations'
  info: {
    description: 'Decorative scroll-driven chevron animation. No fields \u2014 one-off visual block for hackathon pages only.'
    displayName: 'Hackathon Animation'
    icon: 'shapes'
  }
  attributes: {}
}

export interface BlocksImageBlock extends Struct.ComponentSchema {
  collectionName: 'components_blocks_image_blocks'
  info: {
    description: 'Standalone image with optional responsive variants, outline, and full-view support'
    displayName: 'Image Block'
    icon: 'picture'
  }
  attributes: {
    intro: Schema.Attribute.Component<'shared.block-intro', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    media: Schema.Attribute.Component<'shared.localized-media', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    mobileImage: Schema.Attribute.Media<'images'> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    needsFullView: Schema.Attribute.Boolean &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<false>
    needsOutline: Schema.Attribute.Boolean &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<false>
    tabletImage: Schema.Attribute.Media<'images'> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksInfoCard extends Struct.ComponentSchema {
  collectionName: 'components_blocks_info_card'
  info: {
    description: 'Info card with a heading and body, or an optional cover image'
    displayName: 'Info Card'
    icon: 'layout'
  }
  attributes: {
    body: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'basicMarkdownPreset'
        }
      >
    heading: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    image: Schema.Attribute.Media<'images'> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    imageAlt: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksInfoCards extends Struct.ComponentSchema {
  collectionName: 'components_blocks_info_cards'
  info: {
    description: 'Optional heading with three required info cards, each with a heading and body'
    displayName: 'Info Cards'
    icon: 'grid'
  }
  attributes: {
    card1: Schema.Attribute.Component<'blocks.info-card', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    card2: Schema.Attribute.Component<'blocks.info-card', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    card3: Schema.Attribute.Component<'blocks.info-card', false> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    heading: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksInternalAdvert extends Struct.ComponentSchema {
  collectionName: 'components_blocks_internal_adverts'
  info: {
    description: 'Bordered card that promotes another Interledger property from inside a blog post. Every field is optional, but fill in at least three of them, and at least one of the headline or the body.'
    displayName: 'Internal Advert'
    icon: 'bullhorn'
  }
  attributes: {
    body: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'basicMarkdownPreset'
        }
      > &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    cta: Schema.Attribute.Component<'shared.secondary-cta-link', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    headline: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    helperText: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    logo: Schema.Attribute.Component<'shared.localized-media', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    logoLabel: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    socialLinks: Schema.Attribute.Component<'shared.social-link', true> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.SetMinMax<
        {
          max: 6
        },
        number
      >
  }
}

export interface BlocksNavigationCard extends Struct.ComponentSchema {
  collectionName: 'components_blocks_navigation_cards'
  info: {
    description: 'Navigation card with heading and link CTA (internal/external/document).'
    displayName: 'Navigation Card'
    icon: 'cursor'
  }
  attributes: {
    heading: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    secondaryCta: Schema.Attribute.Component<
      'shared.secondary-cta-link',
      false
    > &
      Schema.Attribute.Required
  }
}

export interface BlocksNumberTile extends Struct.ComponentSchema {
  collectionName: 'components_blocks_number_tiles_items'
  info: {
    description: 'Single stat tile: a number, optional currency prefix and suffix, and a description'
    displayName: 'Number Tile'
    icon: 'chart-pie'
  }
  attributes: {
    description: Schema.Attribute.Text &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    number: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    prefix: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    suffix: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksNumberTiles extends Struct.ComponentSchema {
  collectionName: 'components_blocks_number_tiles'
  info: {
    description: 'Row of stat tiles with an optional title (number + optional suffix + description). Minimum 2 tiles.'
    displayName: 'Number Tiles'
    icon: 'chart-pie'
  }
  attributes: {
    intro: Schema.Attribute.Component<'shared.block-intro', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    tiles: Schema.Attribute.Component<'blocks.number-tile', true> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksParagraph extends Struct.ComponentSchema {
  collectionName: 'components_blocks_paragraphs'
  info: {
    description: 'Rich text content block'
    displayName: 'Paragraph'
    icon: 'align-left'
  }
  attributes: {
    alignment: Schema.Attribute.Enumeration<['left', 'center', 'right']> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<'left'>
    content: Schema.Attribute.RichText &
      Schema.Attribute.Required &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'defaultMarkdown'
        }
      > &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksPdfEmbed extends Struct.ComponentSchema {
  collectionName: 'components_blocks_pdf_embeds'
  info: {
    description: 'Inline PDF viewer with download fallback'
    displayName: 'PDF Embed'
    icon: 'file-pdf'
  }
  attributes: {
    externalUrl: Schema.Attribute.String
    file: Schema.Attribute.Media<'files'>
    intro: Schema.Attribute.Component<'shared.block-intro', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    label: Schema.Attribute.String & Schema.Attribute.DefaultTo<'Download file'>
    source: Schema.Attribute.Enumeration<['media_library', 'external_url']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'media_library'>
  }
}

export interface BlocksPodcastItem extends Struct.ComponentSchema {
  collectionName: 'components_blocks_podcast_items'
  info: {
    description: 'A single podcast episode \u2014 series, title, description, and a Castopod or YouTube embed link.'
    displayName: 'Podcast Item'
    icon: 'microphone'
  }
  attributes: {
    description: Schema.Attribute.Text &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    series: Schema.Attribute.Enumeration<
      ['Interledger Salon', 'Future Money', 'Off the Ledger']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: false
        }
      }>
    title: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    url: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: false
        }
      }>
  }
}

export interface BlocksProfile extends Struct.ComponentSchema {
  collectionName: 'components_blocks_profiles'
  info: {
    description: 'Display a single profile page from the collection'
    displayName: 'Profile'
    icon: 'user'
  }
  attributes: {
    profile: Schema.Attribute.Relation<
      'oneToOne',
      'api::profile-page.profile-page'
    >
  }
}

export interface BlocksProfileGrid extends Struct.ComponentSchema {
  collectionName: 'components_blocks_profile_grids'
  info: {
    description: 'Displays profile pages as a summary grid. Option A: show profiles by category (leave profiles empty). Option B: pick profiles manually (leave category empty).'
    displayName: 'Profile Grid'
    icon: 'user'
  }
  attributes: {
    category: Schema.Attribute.String
    intro: Schema.Attribute.Component<'shared.block-intro', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    profiles: Schema.Attribute.Relation<
      'oneToMany',
      'api::profile-page.profile-page'
    >
  }
}

export interface BlocksQuote extends Struct.ComponentSchema {
  collectionName: 'components_blocks_quotes'
  info: {
    description: 'Pull quote with optional author name, image, and link'
    displayName: 'Quote'
    icon: 'quote'
  }
  attributes: {
    authorImage: Schema.Attribute.Media<'images'> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    authorLink: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    authorName: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    intro: Schema.Attribute.Component<'shared.block-intro', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    quote: Schema.Attribute.Text &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksReportSection extends Struct.ComponentSchema {
  collectionName: 'components_blocks_report_sections'
  info: {
    displayName: 'Report Section'
    icon: 'book'
  }
  attributes: {
    heading: Schema.Attribute.String & Schema.Attribute.Required
    reportText: Schema.Attribute.Component<'blocks.report-text', true> &
      Schema.Attribute.Required
  }
}

export interface BlocksReportText extends Struct.ComponentSchema {
  collectionName: 'components_blocks_report_texts'
  info: {
    displayName: 'Report Text'
  }
  attributes: {
    buttonCta: Schema.Attribute.Component<'shared.cta-button', false>
    textContent: Schema.Attribute.RichText &
      Schema.Attribute.Required &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'defaultMarkdown'
        }
      >
    textDisclaimer: Schema.Attribute.RichText &
      Schema.Attribute.Required &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'basicMarkdownPreset'
        }
      >
    textType: Schema.Attribute.Enumeration<
      ['Paragraph', 'Disclaimer', 'References', 'Button']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'Paragraph'>
  }
}

export interface BlocksResourceCard extends Struct.ComponentSchema {
  collectionName: 'components_blocks_resource_cards'
  info: {
    description: 'Resource card with heading, description, and secondary CTA (external/download).'
    displayName: 'Resource Card'
    icon: 'file'
  }
  attributes: {
    description: Schema.Attribute.RichText &
      Schema.Attribute.Required &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'basicMarkdownPreset'
        }
      >
    heading: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    secondaryCta: Schema.Attribute.Component<
      'shared.secondary-cta-link',
      false
    > &
      Schema.Attribute.Required
  }
}

export interface BlocksSplitLayout extends Struct.ComponentSchema {
  collectionName: 'components_blocks_split_layouts'
  info: {
    description: 'Two-column layout: media (image or video) on one side, content (text or quote) on the other.'
    displayName: 'Split Layout'
    icon: 'layout'
  }
  attributes: {
    buttons: Schema.Attribute.Component<'shared.cta-button', true> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.SetMinMax<
        {
          max: 2
        },
        number
      >
    content: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'defaultMarkdown'
        }
      > &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    displayRatio: Schema.Attribute.Enumeration<['3:2', '2:1', '1:1', '1:2']> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: false
        }
      }> &
      Schema.Attribute.DefaultTo<'3:2'>
    imagePosition: Schema.Attribute.Enumeration<['left', 'right']> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<'right'>
    intro: Schema.Attribute.Component<'shared.block-intro', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    layoutType: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.CustomField<'plugin::split-layout-type-picker.layout-type'> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: false
        }
      }> &
      Schema.Attribute.DefaultTo<'image-text'>
    media: Schema.Attribute.Component<'shared.localized-media', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    quote: Schema.Attribute.Text &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    quoteSource: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    videoTitle: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    videoUrl: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksTimeline extends Struct.ComponentSchema {
  collectionName: 'components_blocks_timelines'
  info: {
    description: 'Scrolling timeline of dated events grouped into sections. Section colours follow a fixed sequence; editors do not pick them. Only on a Foundation Page.'
    displayName: 'Timeline'
    icon: 'clock'
  }
  attributes: {
    intro: Schema.Attribute.Component<'shared.block-intro', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    sections: Schema.Attribute.Component<'blocks.timeline-section', true> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.SetMinMax<
        {
          min: 1
        },
        number
      >
  }
}

export interface BlocksTimelineEvent extends Struct.ComponentSchema {
  collectionName: 'components_blocks_timeline_events'
  info: {
    description: 'One dated event in a timeline section: when it happened, what happened, and a one- or two-word tag.'
    displayName: 'Timeline Event'
    icon: 'calendar'
  }
  attributes: {
    date: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    description: Schema.Attribute.Text &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    tag: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksTimelineSection extends Struct.ComponentSchema {
  collectionName: 'components_blocks_timeline_sections'
  info: {
    description: 'A chapter of the timeline. Its heading, subheading and description stay on screen while the reader scrolls through its events.'
    displayName: 'Timeline Section'
    icon: 'layer'
  }
  attributes: {
    description: Schema.Attribute.Text &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    events: Schema.Attribute.Component<'blocks.timeline-event', true> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.SetMinMax<
        {
          min: 1
        },
        number
      >
    heading: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    subheading: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface BlocksTitleCard extends Struct.ComponentSchema {
  collectionName: 'components_blocks_title_cards'
  info: {
    displayName: 'Title Card'
  }
  attributes: {
    description: Schema.Attribute.RichText &
      Schema.Attribute.Required &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'basicMarkdownPreset'
        }
      >
    heading: Schema.Attribute.String & Schema.Attribute.Required
    secondaryCta: Schema.Attribute.Component<
      'shared.secondary-cta-link',
      false
    > &
      Schema.Attribute.Required
    secondSecondaryCta: Schema.Attribute.Component<
      'shared.secondary-cta-link',
      false
    >
    subHeading: Schema.Attribute.String
  }
}

export interface BlocksTitleCardGrid extends Struct.ComponentSchema {
  collectionName: 'components_blocks_title_card_grids'
  info: {
    displayName: 'Title Card Grid'
  }
  attributes: {
    ariaLabel: Schema.Attribute.String & Schema.Attribute.Required
    columns: Schema.Attribute.Enumeration<['Three', 'Two']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'Three'>
    intro: Schema.Attribute.Component<'shared.block-intro', false>
    titleCards: Schema.Attribute.Component<'blocks.title-card', true> &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMax<
        {
          min: 1
        },
        number
      >
  }
}

export interface BlocksVideoEmbed extends Struct.ComponentSchema {
  collectionName: 'components_blocks_video_embeds'
  info: {
    description: 'A YouTube/Vimeo URL, a direct video file URL, or an uploaded video file'
    displayName: 'Video Embed'
    icon: 'play'
  }
  attributes: {
    externalUrl: Schema.Attribute.String
    file: Schema.Attribute.Media<'videos'>
    intro: Schema.Attribute.Component<'shared.block-intro', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    poster: Schema.Attribute.Media<'images'>
    source: Schema.Attribute.Enumeration<['media_library', 'external_url']> &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'external_url'>
    title: Schema.Attribute.String & Schema.Attribute.Required
  }
}

export interface NavigationMenuGroup extends Struct.ComponentSchema {
  collectionName: 'components_navigation_menu_groups'
  info: {
    description: 'A dropdown menu group with child items'
    displayName: 'Menu Group'
    icon: 'layer'
  }
  attributes: {
    href: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    items: Schema.Attribute.Component<'navigation.menu-item', true> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    label: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    subGroups: Schema.Attribute.Component<'navigation.menu-sub-group', true> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface NavigationMenuItem extends Struct.ComponentSchema {
  collectionName: 'components_navigation_menu_items'
  info: {
    description: 'A navigation menu item'
    displayName: 'Menu Item'
    icon: 'link'
  }
  attributes: {
    href: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    label: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    openInNewTab: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
  }
}

export interface NavigationMenuSubGroup extends Struct.ComponentSchema {
  collectionName: 'components_navigation_menu_sub_groups'
  info: {
    description: "A labelled section nested inside a menu group, used to render the footer's tiered link columns"
    displayName: 'Menu Sub-Group'
    icon: 'bulletList'
  }
  attributes: {
    items: Schema.Attribute.Component<'navigation.menu-item', true> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    label: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface SharedArticleBio extends Struct.ComponentSchema {
  collectionName: 'components_shared_article_bios'
  info: {
    displayName: 'Article Bio'
  }
  attributes: {
    author: Schema.Attribute.String & Schema.Attribute.Required
    link: Schema.Attribute.String
    media: Schema.Attribute.Component<'shared.localized-media', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    profileBio: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'basicMarkdownPreset'
        }
      >
  }
}

export interface SharedBlockIntro extends Struct.ComponentSchema {
  collectionName: 'components_shared_block_intros'
  info: {
    description: "Optional heading (H2), subheading (H3) and description shown above a block's content"
    displayName: 'Block Intro'
    icon: 'heading'
  }
  attributes: {
    description: Schema.Attribute.RichText &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'basicMarkdownPreset'
        }
      > &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    heading: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    subheading: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface SharedCategory extends Struct.ComponentSchema {
  collectionName: 'components_shared_categories'
  info: {
    displayName: 'Category'
  }
  attributes: {
    categoryValue: Schema.Attribute.Enumeration<
      [
        'Community',
        'Engineering',
        'Grantmaking',
        'Interledger Technology',
        'News',
        'Policy and Advocacy',
        'Thought Leadership'
      ]
    >
  }
}

export interface SharedCtaButton extends Struct.ComponentSchema {
  collectionName: 'components_shared_cta_buttons'
  info: {
    description: 'One call-to-action button. Used inside the CTA Buttons block.'
    displayName: 'CTA Button'
  }
  attributes: {
    document: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
    external: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
    link: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    style: Schema.Attribute.Enumeration<['primary', 'secondary']> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<'primary'>
    text: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface SharedCtaLink extends Struct.ComponentSchema {
  collectionName: 'components_shared_cta_links'
  info: {
    displayName: 'Call-to-action Link'
  }
  attributes: {
    document: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
    external: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
    link: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    style: Schema.Attribute.Enumeration<['primary', 'secondary']> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<'primary'>
    text: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface SharedHero extends Struct.ComponentSchema {
  collectionName: 'components_shared_heroes'
  info: {
    description: 'Hero section with title, description and background image'
    displayName: 'Hero'
    icon: 'star'
  }
  attributes: {
    backgroundImageMobile: Schema.Attribute.Media<'images'> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    description: Schema.Attribute.Text &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    hero_call_to_action: Schema.Attribute.Component<'shared.cta-link', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    media: Schema.Attribute.Component<'shared.localized-media', false> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    title: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface SharedHeroSection extends Struct.ComponentSchema {
  collectionName: 'components_shared_hero_sections'
  info: {
    displayName: 'hero section'
  }
  attributes: {
    hero_call_to_action: Schema.Attribute.Component<'shared.cta-link', true> &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    hero_content: Schema.Attribute.Text &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    hero_title: Schema.Attribute.Text &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface SharedLocalizedMedia extends Struct.ComponentSchema {
  collectionName: 'components_shared_localized_media'
  info: {
    description: 'Image with per-locale alternative text and optional per-locale image override (for graphics with text baked in)'
    displayName: 'Localized Media'
    icon: 'picture'
  }
  attributes: {
    alternativeText: Schema.Attribute.Text &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    image: Schema.Attribute.Media<'images'> &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface SharedPrimaryCtaLink extends Struct.ComponentSchema {
  collectionName: 'components_shared_primary_cta_links'
  info: {
    displayName: 'Primary CTA Link'
  }
  attributes: {
    document: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
    external: Schema.Attribute.Boolean &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }> &
      Schema.Attribute.DefaultTo<false>
    link: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    text: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface SharedRelatedArticle extends Struct.ComponentSchema {
  collectionName: 'components_shared_related_articles'
  info: {
    displayName: 'Related Article'
  }
  attributes: {
    slug: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.CustomField<'plugin::related-article-slug.related-article-slug'>
  }
}

export interface SharedReportDate extends Struct.ComponentSchema {
  collectionName: 'components_shared_report_dates'
  info: {
    description: 'Publish and last-updated dates for a report. Only add this component when you want to show dates on the page.'
    displayName: 'Report Date'
  }
  attributes: {
    lastUpdated: Schema.Attribute.Date &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    publishDate: Schema.Attribute.Date &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface SharedSecondaryCtaLink extends Struct.ComponentSchema {
  collectionName: 'components_shared_secondary_cta_links'
  info: {
    displayName: 'Secondary CTA Link'
  }
  attributes: {
    document: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>
    external: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>
    link: Schema.Attribute.String & Schema.Attribute.Required
    text: Schema.Attribute.String & Schema.Attribute.Required
  }
}

export interface SharedSection extends Struct.ComponentSchema {
  collectionName: 'components_shared_sections'
  info: {
    displayName: 'Text Block'
  }
  attributes: {
    content: Schema.Attribute.Blocks &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    name: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
    title: Schema.Attribute.String &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

export interface SharedSocialLink extends Struct.ComponentSchema {
  collectionName: 'components_shared_social_links'
  info: {
    description: 'One social profile button. The icon comes from the link host, so LinkedIn, Instagram, X, Mastodon, YouTube, GitHub and Slack are recognized. Any other host gets a generic link icon.'
    displayName: 'Social Link'
    icon: 'link'
  }
  attributes: {
    url: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetPluginOptions<{
        i18n: {
          localized: true
        }
      }>
  }
}

declare module '@strapi/strapi' {
  export namespace Public {
    export interface ComponentSchemas {
      'blocks.agenda': BlocksAgenda
      'blocks.agenda-item': BlocksAgendaItem
      'blocks.blockquote': BlocksBlockquote
      'blocks.callout-text': BlocksCalloutText
      'blocks.card-grid': BlocksCardGrid
      'blocks.carousel': BlocksCarousel
      'blocks.carousel-logo': BlocksCarouselLogo
      'blocks.code-block': BlocksCodeBlock
      'blocks.cta-buttons': BlocksCtaButtons
      'blocks.cta-strip': BlocksCtaStrip
      'blocks.donation-card': BlocksDonationCard
      'blocks.donation-cards': BlocksDonationCards
      'blocks.event-card': BlocksEventCard
      'blocks.event-card-apply': BlocksEventCardApply
      'blocks.event-card-when': BlocksEventCardWhen
      'blocks.event-card-where': BlocksEventCardWhere
      'blocks.faq': BlocksFaq
      'blocks.faq-item': BlocksFaqItem
      'blocks.faq-section': BlocksFaqSection
      'blocks.grant-faq-item': BlocksGrantFaqItem
      'blocks.grant-faq-section': BlocksGrantFaqSection
      'blocks.hackathon-animation': BlocksHackathonAnimation
      'blocks.image-block': BlocksImageBlock
      'blocks.info-card': BlocksInfoCard
      'blocks.info-cards': BlocksInfoCards
      'blocks.internal-advert': BlocksInternalAdvert
      'blocks.navigation-card': BlocksNavigationCard
      'blocks.number-tile': BlocksNumberTile
      'blocks.number-tiles': BlocksNumberTiles
      'blocks.paragraph': BlocksParagraph
      'blocks.pdf-embed': BlocksPdfEmbed
      'blocks.podcast-item': BlocksPodcastItem
      'blocks.profile': BlocksProfile
      'blocks.profile-grid': BlocksProfileGrid
      'blocks.quote': BlocksQuote
      'blocks.report-section': BlocksReportSection
      'blocks.report-text': BlocksReportText
      'blocks.resource-card': BlocksResourceCard
      'blocks.split-layout': BlocksSplitLayout
      'blocks.timeline': BlocksTimeline
      'blocks.timeline-event': BlocksTimelineEvent
      'blocks.timeline-section': BlocksTimelineSection
      'blocks.title-card': BlocksTitleCard
      'blocks.title-card-grid': BlocksTitleCardGrid
      'blocks.video-embed': BlocksVideoEmbed
      'navigation.menu-group': NavigationMenuGroup
      'navigation.menu-item': NavigationMenuItem
      'navigation.menu-sub-group': NavigationMenuSubGroup
      'shared.article-bio': SharedArticleBio
      'shared.block-intro': SharedBlockIntro
      'shared.category': SharedCategory
      'shared.cta-button': SharedCtaButton
      'shared.cta-link': SharedCtaLink
      'shared.hero': SharedHero
      'shared.hero-section': SharedHeroSection
      'shared.localized-media': SharedLocalizedMedia
      'shared.primary-cta-link': SharedPrimaryCtaLink
      'shared.related-article': SharedRelatedArticle
      'shared.report-date': SharedReportDate
      'shared.secondary-cta-link': SharedSecondaryCtaLink
      'shared.section': SharedSection
      'shared.social-link': SharedSocialLink
    }
  }
}
