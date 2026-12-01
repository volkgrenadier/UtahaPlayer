import { Navigate, useRoutes } from 'react-router-dom'
import HomeGuide from '../Home/HomeGuide'
import Music from '../Music/Music'
import Video from '../Video/Video'
import Photo from '../Photo/Photo'
import Collect from '../Collect/Collect'
import Resently from '../Resently/Resently'
import PhotoSlideShow from '../Photo/PhotoSlideShow/PhotoSlideShow'
import Settings from '../../ui/Settings'
import PlayerStudio from '../../ui/PlayerStudio'
import CapturedImageEditor from '../../ui/CapturedImageEditor'
export default function Routes() {
  return useRoutes([
    { path: '/', element: <HomeGuide /> },
    { path: '/music', element: <Music /> },
    { path: '/music/focus', element: <Music /> },
    { path: '/music/style', element: <PlayerStudio /> },
    { path: '/video', element: <Video /> },
    { path: '/photo', element: <Photo /> },
    { path: '/photo/:id', element: <Photo /> },
    { path: '/photo/edit/:id', element: <Photo /> },
    { path: '/photo-capture', element: <CapturedImageEditor /> },
    { path: '/collect', element: <Collect /> },
    { path: '/recent', element: <Resently /> },
    { path: '/settings', element: <Settings /> },
    { path: '/resently', element: <Navigate replace to="/recent" /> },
    { path: '/slideshow', element: <PhotoSlideShow /> },
    { path: '*', element: <Navigate replace to="/" /> }
  ])
}
