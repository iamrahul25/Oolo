import React from 'react'
import EmojiPicker, { Theme, type EmojiClickData } from 'emoji-picker-react'

export type { EmojiClickData }

export default function LazyEmojiPicker({
  isLight,
  onEmojiClick,
}: {
  isLight: boolean
  onEmojiClick: (data: EmojiClickData) => void
}) {
  return (
    <EmojiPicker
      onEmojiClick={onEmojiClick}
      theme={isLight ? Theme.LIGHT : Theme.DARK}
    />
  )
}
