import React, { memo } from 'react'
import Pickup from '../../ui/atelier/Pickup'
import grooves from '../../ui/atelier/grooves.svg'
import Icon from '../../ui/atelier/Icon'
import { useRecordRotor } from '../../ui/atelier/recordMotion'
import { sleeve } from '../../ui/atelier/media'
import { toFileUrl } from '../../utils/mediaUrl'

export default memo(function VinylPlayer({
  isPlaying = false,
  labelColor = '#cf334d',
  coverImage,
  onTogglePlay,
  title = '黑胶唱盘',
  standalone = false,
  className = '',
  style
}) {
  const rotor = useRecordRotor()
  return (
    <div
      className={`turntable${standalone ? ' focus-deck' : ''} ${className}`}
      role="group"
      aria-label={title + ' 黑胶唱盘'}
      style={style}
    >
      <div className={'deck-assembly' + (standalone ? ' focus-mechanics' : '')}>
        <button
          type="button"
          className={'platter' + (isPlaying ? ' is-playing' : '')}
          onClick={onTogglePlay}
          aria-label={isPlaying ? '暂停唱片播放' : '开始唱片播放'}
          style={{ '--vinyl-label': labelColor }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              if (!e.repeat) onTogglePlay?.()
            }
          }}
        >
          <span className="record" aria-hidden="true" data-testid="vinyl-record">
            <span className="record-rotor" ref={rotor}>
              <span className="record-pressing">
                <img className="vinyl-cuts" src={grooves} alt="" />
              </span>
              <span className="record-label">
                <img
                  data-testid="vinyl-cover"
                  src={coverImage && coverImage !== sleeve ? toFileUrl(coverImage) : sleeve}
                  alt=""
                  draggable={false}
                  onError={(e) => {
                    if (e.currentTarget.getAttribute('src') !== sleeve) e.currentTarget.src = sleeve
                  }}
                />
              </span>
            </span>
            <i className="record-pin" />
          </span>
          <span className="disc-affordance">
            <Icon name={isPlaying ? 'pause' : 'play'} size={22} />
          </span>
        </button>
        <Pickup />
      </div>
    </div>
  )
})
