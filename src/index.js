import './runtimeSetup'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { createHashRouter, RouterProvider } from 'react-router-dom'
import App from './App'
const router = createHashRouter([{ path:'*', element:<App /> }], { future:{v7_relativeSplatPath:true} })
ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode><RouterProvider router={router} future={{v7_startTransition:true}} /></React.StrictMode>
)
