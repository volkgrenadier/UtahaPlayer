import React, {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react'
import { Image as KonvaImage, Layer, Line, Rect, Stage, Text, Transformer } from 'react-konva'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import WarningAmberIcon from '@mui/icons-material/WarningAmber'
import { toFileUrl } from '../../../utils/mediaUrl'
import {
    canvasToArrayBuffer,
    clampCropRect,
    createEditorDocument,
    cropDocument,
    fitDocumentInViewport,
    flipDocument,
    getDisplayName,
    getExportFormat,
    getSourceExtension,
    renderDocument,
    renderDocumentBase,
    rotateDocument,
} from './editorDocument'
import {Button,KeyButton,Range} from '../../../ui/atelier/Controls'
import Icon from '../../../ui/atelier/Icon'
import './PhotoEditor.scss'

const SOURCE_LOAD_ERROR = '无法读取这张图片，请确认文件仍然存在且格式受支持。'

const getImageSource = (image) => toFileUrl(image?.url || image?.src || image?.path || image?.sourcePath || '')
const getImagePath = (image) => image?.path || image?.sourcePath || image?.src || ''
const getSourceDimensions = (image) => ({
    width: image?.naturalWidth || image?.width || 1,
    height: image?.naturalHeight || image?.height || 1,
})

const createTimeline = (document = null) => ({ past: [], present: document, future: [] })

const useDocumentHistory = () => {
    const [timeline, setTimeline] = useState(() => createTimeline())

    const reset = useCallback((document) => setTimeline(createTimeline(document)), [])

    const commit = useCallback((updater) => {
        setTimeline((current) => {
            if (!current.present) return current
            const next = typeof updater === 'function' ? updater(current.present) : updater
            if (!next || next === current.present) return current
            return {
                past: [...current.past, current.present],
                present: next,
                future: [],
            }
        })
    }, [])

    const replace = useCallback((updater) => {
        setTimeline((current) => {
            if (!current.present) return current
            const next = typeof updater === 'function' ? updater(current.present) : updater
            return next && next !== current.present ? { ...current, present: next } : current
        })
    }, [])

    const undo = useCallback(() => {
        setTimeline((current) => {
            if (!current.past.length) return current
            const previous = current.past[current.past.length - 1]
            return {
                past: current.past.slice(0, -1),
                present: previous,
                future: [current.present, ...current.future],
            }
        })
    }, [])

    const redo = useCallback(() => {
        setTimeline((current) => {
            if (!current.future.length) return current
            const next = current.future[0]
            return {
                past: [...current.past, current.present],
                present: next,
                future: current.future.slice(1),
            }
        })
    }, [])

    return {
        document: timeline.present,
        canUndo: timeline.past.length > 0,
        canRedo: timeline.future.length > 0,
        reset,
        commit,
        replace,
        undo,
        redo,
    }
}

const PhotoEditor = ({ selectedImage, onDirtyChange, onSaved, onExit, saveImage = null, allowOverwrite = true }) => {
    const displayAreaRef = useRef(null)
    const stageRef = useRef(null)
    const cropRectRef = useRef(null)
    const transformerRef = useRef(null)
    const isDrawingRef = useRef(false)
    const activeLineIdRef = useRef(null)

    const [containerSize, setContainerSize] = useState({ width: 800, height: 600 })
    const [sourceImage, setSourceImage] = useState(null)
    const [savedDocument, setSavedDocument] = useState(null)
    const [loadState, setLoadState] = useState({ status: 'idle', message: '' })
    const [editMode, setEditMode] = useState('filter')
    const [view, setView] = useState({ scale: 1, x: 0, y: 0 })
    const [cropRect, setCropRect] = useState(null)
    const [drawColor, setDrawColor] = useState('#9d2f5c')
    const [drawWidth, setDrawWidth] = useState(6)
    const [compareOriginal, setCompareOriginal] = useState(false)
    const [textValue, setTextValue] = useState('')
    const [cropRatio, setCropRatio] = useState(1)
    const [cropPct, setCropPct] = useState(85)
    const [adjust, setAdjust] = useState({ brightness: 100, contrast: 100 })
    const [overwriteDialogOpen, setOverwriteDialogOpen] = useState(false)
    const [saving, setSaving] = useState(false)
    const [saveNotice, setSaveNotice] = useState(null)

    const {
        document,
        canUndo,
        canRedo,
        reset: resetHistory,
        commit,
        replace,
        undo,
        redo
    } = useDocumentHistory()

    const imageSource = getImageSource(selectedImage)
    const sourcePath = getImagePath(selectedImage)
    const sourceFileName = selectedImage?.fileName || selectedImage?.name || ''
    const sourceDescriptor = sourceFileName || sourcePath
    const sourceExtension = getSourceExtension(sourceDescriptor)
    const copyOnly = !['jpeg','jpg','png'].includes(sourceExtension) || window.electronFeatures?.runtime === 'browser'
    const dirty = Boolean(document && savedDocument && document !== savedDocument)

    useEffect(() => {
        onDirtyChange?.(dirty)
    }, [dirty, onDirtyChange])

    useEffect(() => {
        const handleBeforeUnload = (event) => {
            if (!dirty) return
            event.preventDefault()
            event.returnValue = ''
        }
        window.addEventListener('beforeunload', handleBeforeUnload)
        return () => window.removeEventListener('beforeunload', handleBeforeUnload)
    }, [dirty])

    useEffect(() => {
        let canceled = false
        setSourceImage(null)
        setSavedDocument(null)
        resetHistory(null)
        setSaveNotice(null)
        setCropRect(null)
        setEditMode('filter')

        if (!imageSource) {
            setLoadState({ status: 'idle', message: '' })
            return () => {
                canceled = true
            }
        }

        setLoadState({ status: 'loading', message: '正在读取原始图片…' })
        const image = new window.Image()
        image.decoding = 'async'
        image.onload = () => {
            if (canceled) return
            const dimensions = getSourceDimensions(image)
            const initialDocument = createEditorDocument(dimensions.width, dimensions.height)
            setSourceImage(image)
            resetHistory(initialDocument)
            setSavedDocument(initialDocument)
            setDrawWidth(Math.max(2, Math.round(Math.max(dimensions.width, dimensions.height) / 700)))
            setLoadState({ status: 'ready', message: '' })
        }
        image.onerror = () => {
            if (!canceled) setLoadState({ status: 'error', message: SOURCE_LOAD_ERROR })
        }
        image.src = imageSource

        return () => {
            canceled = true
        }
    }, [imageSource, resetHistory])

    useLayoutEffect(() => {
        const element = displayAreaRef.current
        if (!element) return undefined
        const updateSize = () => {
            setContainerSize({
                width: Math.max(1, element.clientWidth),
                height: Math.max(1, element.clientHeight)
            })
        }
        updateSize()
        const observer = new ResizeObserver(updateSize)
        observer.observe(element)
        return () => observer.disconnect()
    }, [])

    const documentBrightness = document?.brightness
    const documentContrast = document?.contrast
    const documentHeight = document?.height
    const documentMatrix = document?.matrix
    const documentSourceHeight = document?.sourceHeight
    const documentSourceWidth = document?.sourceWidth
    const documentWidth = document?.width
    const previewDocument = useMemo(() => {
        if (!sourceImage || !documentMatrix) return null
        return renderDocumentBase(
            sourceImage,
            {
                brightness: documentBrightness,
                contrast: documentContrast,
                height: documentHeight,
                matrix: documentMatrix,
                sourceHeight: documentSourceHeight,
                sourceWidth: documentSourceWidth,
                width: documentWidth
            },
            2048
        )
    }, [
        documentBrightness,
        documentContrast,
        documentHeight,
        documentMatrix,
        documentSourceHeight,
        documentSourceWidth,
        documentWidth,
        sourceImage
    ])

    const originalDocument = useMemo(() => {
        if (!sourceImage) return null
        const dimensions = getSourceDimensions(sourceImage)
        return createEditorDocument(dimensions.width, dimensions.height)
    }, [sourceImage])

    const originalPreview = useMemo(() => {
        if (!sourceImage || !originalDocument) return null
        return renderDocumentBase(sourceImage, originalDocument, 2048)
    }, [originalDocument, sourceImage])

    const visibleDocument = compareOriginal ? originalDocument : document
    const visiblePreview = compareOriginal ? originalPreview : previewDocument
    const visibleWidth = visibleDocument?.width
    const visibleHeight = visibleDocument?.height

    const resetView = useCallback(() => {
        if (!visibleWidth || !visibleHeight) return
        setView(fitDocumentInViewport(visibleWidth, visibleHeight, containerSize.width, containerSize.height))
    }, [containerSize.height, containerSize.width, visibleHeight, visibleWidth])

    useEffect(() => {
        resetView()
    }, [resetView])

    useEffect(() => {
        if (editMode !== 'crop' || !transformerRef.current || !cropRectRef.current) return
        transformerRef.current.nodes([cropRectRef.current])
        transformerRef.current.getLayer()?.batchDraw()
    }, [cropRect, editMode])

    const toDocumentPoint = useCallback(() => {
        const pointer = stageRef.current?.getPointerPosition()
        if (!pointer) return null
        return {
            x: (pointer.x - view.x) / view.scale,
            y: (pointer.y - view.y) / view.scale
        }
    }, [view])

    const isInsideDocument = useCallback(
        (point) =>
            Boolean(
                point &&
                    document &&
                    point.x >= 0 &&
                    point.y >= 0 &&
                    point.x <= document.width &&
                    point.y <= document.height
            ),
        [document]
    )

    const handleWheel = useCallback(
        (event) => {
            event.evt.preventDefault()
            if (!visibleWidth || !visibleHeight) return
            const pointer = stageRef.current?.getPointerPosition()
            if (!pointer) return
            const point = {
                x: (pointer.x - view.x) / view.scale,
                y: (pointer.y - view.y) / view.scale
            }
            const factor = event.evt.deltaY < 0 ? 1.12 : 1 / 1.12
            const fit = fitDocumentInViewport(
                visibleWidth,
                visibleHeight,
                containerSize.width,
                containerSize.height
            ).scale
            const nextScale = Math.max(fit * 0.25, Math.min(view.scale * factor, fit * 12))
            setView({
                scale: nextScale,
                x: pointer.x - point.x * nextScale,
                y: pointer.y - point.y * nextScale
            })
        },
        [containerSize.height, containerSize.width, view, visibleHeight, visibleWidth]
    )

    const startDrawing = useCallback(() => {
        if (editMode !== 'draw' || saving) return
        const point = toDocumentPoint()
        if (!isInsideDocument(point)) return
        const line = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
            points: [point.x, point.y],
            color: drawColor,
            width: drawWidth
        }
        activeLineIdRef.current = line.id
        isDrawingRef.current = true
        commit((current) => ({ ...current, lines: [...current.lines, line] }))
    }, [commit, drawColor, drawWidth, editMode, isInsideDocument, saving, toDocumentPoint])

    const continueDrawing = useCallback(() => {
        if (!isDrawingRef.current || editMode !== 'draw') return
        const point = toDocumentPoint()
        if (!point) return
        const clampedPoint = {
            x: Math.max(0, Math.min(point.x, document.width)),
            y: Math.max(0, Math.min(point.y, document.height))
        }
        replace((current) => ({
            ...current,
            lines: current.lines.map((line) =>
                line.id === activeLineIdRef.current
                    ? { ...line, points: [...line.points, clampedPoint.x, clampedPoint.y] }
                    : line
            )
        }))
    }, [document, editMode, replace, toDocumentPoint])

    const stopDrawing = useCallback(() => {
        isDrawingRef.current = false
        activeLineIdRef.current = null
    }, [])

    const addText = useCallback(
        (event) => {
            if (editMode !== 'text' || saving) return
            if (event.target !== event.target.getStage() && event.target.getClassName() !== 'Image') return
            const point = toDocumentPoint()
            if (!isInsideDocument(point)) return
            const value = textValue
            if (value === null || value.trim() === '') return
            const fontSize = Math.max(18, Math.round(Math.min(document.width, document.height) / 24))
            commit((current) => ({
                ...current,
                texts: [
                    ...current.texts,
                    {
                        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
                        x: point.x,
                        y: point.y,
                        text: value,
                        fontSize,
                        fill: drawColor,
                        rotation: 0,
                        scaleX: 1,
                        scaleY: 1
                    }
                ]
            }))
        },
        [commit, document, drawColor, editMode, isInsideDocument, saving, toDocumentPoint, textValue]
    )

    const [editingTextId, setEditingTextId] = useState(null)
    const editText = (text) => {
        setTextValue(text.text)
        setEditingTextId(text.id)
        setEditMode('text')
    }
    const applyText = () => {
        commit((d) => ({
            ...d,
            texts: textValue.trim()
                ? d.texts.map((t) => (t.id === editingTextId ? { ...t, text: textValue } : t))
                : d.texts.filter((t) => t.id !== editingTextId)
        }))
        setEditingTextId(null)
        setTextValue('')
    }

    const activateCrop = useCallback(() => {
        if (!document) return
        const insetX = Math.round(document.width * 0.06)
        const insetY = Math.round(document.height * 0.06)
        setCropRect({
            x: insetX,
            y: insetY,
            width: document.width - insetX * 2,
            height: document.height - insetY * 2
        })
        setEditMode('crop')
    }, [document])

    const confirmCrop = useCallback(() => {
        if (!cropRect) return
        commit((current) => cropDocument(current, cropRect))
        setCropRect(null)
        setEditMode('pan')
    }, [commit, cropRect])

    const cancelCrop = useCallback(() => {
        setCropRect(null)
        setEditMode('pan')
    }, [])

    const updateCropFromNode = useCallback(() => {
        const node = cropRectRef.current
        if (!node || !document) return
        const nextRect = clampCropRect(
            {
                x: node.x(),
                y: node.y(),
                width: node.width() * node.scaleX(),
                height: node.height() * node.scaleY()
            },
            document.width,
            document.height
        )
        node.scale({ x: 1, y: 1 })
        setCropRect(nextRect)
    }, [document])

    const resetEdits = useCallback(() => {
        if (!sourceImage || !document) return
        if (dirty && !window.confirm('重置将放弃当前图片的全部编辑，是否继续？')) return
        const dimensions = getSourceDimensions(sourceImage)
        const initialDocument = createEditorDocument(dimensions.width, dimensions.height)
        commit(initialDocument)
        setCropRect(null)
        setEditMode('pan')
    }, [commit, dirty, document, sourceImage])

    const handleSave = useCallback(
        async (mode) => {
            if (saving || !document || !sourceImage) return
            if (!sourcePath) {
                setSaveNotice({ tone: 'error', text: '无法确定原始文件路径，不能保存。' })
                return
            }
            if ((copyOnly || !allowOverwrite) && mode === 'overwrite') {
                setSaveNotice({
                    tone: 'warning',
                    text: allowOverwrite
                        ? '此来源可导出为独立副本。'
                        : '截图只能保存副本，不能覆盖采集源。'
                })
                return
            }
            if (typeof (saveImage || window.electronFeatures?.saveEditedImage) !== 'function') {
                setSaveNotice({ tone: 'error', text: '当前运行环境未提供安全图片保存接口。' })
                return
            }

            setSaving(true)
            setSaveNotice({ tone: 'info', text: mode === 'copy' ? '正在准备图片副本…' : '正在安全覆盖原图…' })
            try {
                const format = getExportFormat(sourceDescriptor)
                const canvas = renderDocument(sourceImage, document)
                const raster = await canvasToArrayBuffer(canvas, format)
                const result = await (saveImage || window.electronFeatures.saveEditedImage)({
                    sourcePath,
                    mode,
                    format,
                    raster
                })

                if (result?.status === 'canceled') {
                    setSaveNotice({ tone: 'info', text: '已取消保存，编辑内容仍然保留。' })
                    return
                }
                if (result?.status !== 'saved') {
                    setSaveNotice({
                        tone: 'error',
                        text: result?.message || '保存失败，原文件未被修改。'
                    })
                    return
                }

                if (mode === 'overwrite') {
                    const rebasedDocument = createEditorDocument(canvas.width, canvas.height)
                    setSourceImage(canvas)
                    resetHistory(rebasedDocument)
                    setSavedDocument(rebasedDocument)
                } else {
                    setSavedDocument(document)
                }
                setSaveNotice({
                    tone: 'success',
                    text:
                        mode === 'copy'
                            ? saveImage
                                ? '图片副本已保存。'
                                : '图片副本已保存并加入图库。'
                            : '原图已安全更新。'
                })
                onSaved?.(result.image, {
                    mode,
                    sourcePath,
                    outputPath: result.outputPath
                })
            } catch (error) {
                setSaveNotice({
                    tone: 'error',
                    text: error?.message || '保存失败，编辑内容仍然保留。'
                })
            } finally {
                setSaving(false)
                setOverwriteDialogOpen(false)
            }
        },
        [
            document,
            copyOnly,
            onSaved,
            resetHistory,
            saving,
            sourceDescriptor,
            sourceImage,
            sourcePath,
            saveImage,
            allowOverwrite
        ]
    )

    useEffect(() => {
        const isEditableTarget = (target) =>
            target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
        const handleKeyDown = (event) => {
            if (isEditableTarget(event.target)) return
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
                event.preventDefault()
                event.shiftKey ? redo() : undo()
            } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
                event.preventDefault()
                redo()
            } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
                event.preventDefault()
                handleSave('copy')
            } else if (event.key === 'Escape' && editMode === 'crop') {
                cancelCrop()
            }
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [cancelCrop, editMode, handleSave, redo, undo])

    if (!selectedImage) {
        return <div className="PhotoEditor_empty">从左侧图库选择一张图片开始查看或编辑</div>
    }

    const crop = cropRect && document ? clampCropRect(cropRect, document.width, document.height) : null
    const fileName = selectedImage.title || sourceFileName || getDisplayName(sourcePath)

    const tools = [
        ['filter', '显影调整', '显影', 'sliders'],
        ['pan', '平移与缩放', '视图', 'zoom'],
        ['turn', '旋转与翻转', '变换', 'rotate'],
        ['crop', '构图裁剪', '裁剪', 'crop'],
        ['draw', '手绘批注', '手绘', 'brush'],
        ['text', '题字落款', '题字', 'text']
    ]
    const frame = (r, pct) => {
        if (!document) return
        const w = Math.max(1, Math.round((Math.min(document.width, document.height * r) * pct) / 100)),
            h = Math.max(1, Math.round(w / r))
        setCropRect(
            clampCropRect(
                { x: (document.width - w) / 2, y: (document.height - h) / 2, width: w, height: h },
                document.width,
                document.height
            )
        )
    }
    const choose = (k) => {
        if (k === 'crop') {
            activateCrop()
            frame(cropRatio, cropPct)
        } else {
            setCropRect(null)
            setEditMode(k)
        }
    }
    const zoom = (v) => {
        const scale = v / 100
        setView({
            scale,
            x: (containerSize.width - document.width * scale) / 2,
            y: (containerSize.height - document.height * scale) / 2
        })
    }
    return (
        <div className="bench-page print-editor">
            <header className="page-heading">
                <div>
                    <h1>{fileName}</h1>
                    <p>
                        {allowOverwrite
                            ? '非破坏性显影调整、构图裁剪与批注'
                            : '无损编辑视频截帧并导出独立图像副本'}
                    </p>
                </div>
                <div className="actions">
                    <Button
                        kind="text-link"
                        icon="back"
                        onClick={onExit}
                        label={allowOverwrite ? '返回图片预览' : '返回审片室'}
                    >
                        {allowOverwrite ? '返回检片台' : '返回审片室'}
                    </Button>
                    <Button
                        kind="btn primary"
                        icon="save"
                        disabled={saving || !sourceImage}
                        onClick={() => handleSave('copy')}
                    >
                        {saving ? '正在导出…' : '导出图像副本'}
                    </Button>
                </div>
            </header>
            <div className="editor-shell">
                <div className="editor-tools" role="group" aria-label="暗房工具箱">
                    {tools.map(([k, label, name, i]) => (
                        <button
                            key={k}
                            className="bench-tool"
                            disabled={!document || saving}
                            aria-label={label}
                            aria-pressed={k === editMode}
                            onClick={() => choose(k)}
                        >
                            <Icon name={i} size={19} />
                            <span>{name}</span>
                        </button>
                    ))}
                </div>
                <section className="edit-proof">
                    <div
                        className="canvas-mat"
                        ref={displayAreaRef}
                        tabIndex={0}
                        aria-label="图像精修画布"
                        onKeyDown={(e) => {
                            if (
                                editMode === 'crop' &&
                                crop &&
                                ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)
                            ) {
                                e.preventDefault()
                                const d = e.shiftKey ? 10 : 1
                                setCropRect(
                                    clampCropRect(
                                        {
                                            ...crop,
                                            x:
                                                crop.x +
                                                (e.key === 'ArrowRight' ? d : e.key === 'ArrowLeft' ? -d : 0),
                                            y:
                                                crop.y +
                                                (e.key === 'ArrowDown' ? d : e.key === 'ArrowUp' ? -d : 0)
                                        },
                                        document.width,
                                        document.height
                                    )
                                )
                            }
                        }}
                    >
                        {loadState.status === 'loading' && (
                            <div className="PhotoEditor_canvasMessage">
                                <span className="PhotoEditor_spinner" />
                                {loadState.message}
                            </div>
                        )}
                        {loadState.status === 'error' && (
                            <div className="PhotoEditor_canvasMessage error">{loadState.message}</div>
                        )}
                        {visibleDocument && visiblePreview && (
                            <Stage
                                ref={stageRef}
                                width={containerSize.width}
                                height={containerSize.height}
                                scaleX={view.scale}
                                scaleY={view.scale}
                                x={view.x}
                                y={view.y}
                                draggable={editMode === 'pan' && !compareOriginal}
                                onDragEnd={(event) =>
                                    setView((current) => ({
                                        ...current,
                                        x: event.target.x(),
                                        y: event.target.y()
                                    }))
                                }
                                onWheel={handleWheel}
                                onMouseDown={startDrawing}
                                onMouseMove={continueDrawing}
                                onMouseUp={stopDrawing}
                                onMouseLeave={stopDrawing}
                                onClick={addText}
                            >
                                <Layer>
                                    <Rect
                                        x={0}
                                        y={0}
                                        width={visibleDocument.width}
                                        height={visibleDocument.height}
                                        fill="#111318"
                                        shadowColor="#000"
                                        shadowBlur={30 / view.scale}
                                        shadowOpacity={0.45}
                                    />
                                    <KonvaImage
                                        image={visiblePreview}
                                        x={0}
                                        y={0}
                                        width={visibleDocument.width}
                                        height={visibleDocument.height}
                                        listening={editMode === 'draw' || editMode === 'text'}
                                    />

                                    {!compareOriginal &&
                                        document.lines.map((line) => (
                                            <Line
                                                key={line.id}
                                                points={line.points}
                                                stroke={line.color}
                                                strokeWidth={line.width}
                                                lineCap="round"
                                                lineJoin="round"
                                                perfectDrawEnabled={false}
                                                listening={false}
                                            />
                                        ))}

                                    {!compareOriginal &&
                                        document.texts.map((text) => (
                                            <Text
                                                key={text.id}
                                                x={text.x}
                                                y={text.y}
                                                text={text.text}
                                                fontSize={text.fontSize}
                                                fill={text.fill}
                                                rotation={text.rotation || 0}
                                                scaleX={text.scaleX ?? 1}
                                                scaleY={text.scaleY ?? 1}
                                                fontFamily="Segoe UI Variable, Segoe UI, sans-serif"
                                                draggable={editMode === 'text'}
                                                onDragEnd={(event) =>
                                                    commit((current) => ({
                                                        ...current,
                                                        texts: current.texts.map((item) =>
                                                            item.id === text.id
                                                                ? {
                                                                      ...item,
                                                                      x: event.target.x(),
                                                                      y: event.target.y()
                                                                  }
                                                                : item
                                                        )
                                                    }))
                                                }
                                                onDblClick={() => editText(text)}
                                                onDblTap={() => editText(text)}
                                            />
                                        ))}

                                    {!compareOriginal && editMode === 'crop' && crop && (
                                        <>
                                            <Rect
                                                x={0}
                                                y={0}
                                                width={document.width}
                                                height={crop.y}
                                                fill="rgba(0,0,0,.62)"
                                                listening={false}
                                            />
                                            <Rect
                                                x={0}
                                                y={crop.y}
                                                width={crop.x}
                                                height={crop.height}
                                                fill="rgba(0,0,0,.62)"
                                                listening={false}
                                            />
                                            <Rect
                                                x={crop.x + crop.width}
                                                y={crop.y}
                                                width={document.width - crop.x - crop.width}
                                                height={crop.height}
                                                fill="rgba(0,0,0,.62)"
                                                listening={false}
                                            />
                                            <Rect
                                                x={0}
                                                y={crop.y + crop.height}
                                                width={document.width}
                                                height={document.height - crop.y - crop.height}
                                                fill="rgba(0,0,0,.62)"
                                                listening={false}
                                            />
                                            <Rect
                                                ref={cropRectRef}
                                                {...crop}
                                                stroke="#d45c7b"
                                                strokeWidth={2 / view.scale}
                                                draggable
                                                dragBoundFunc={(position) => ({
                                                    x: Math.max(
                                                        0,
                                                        Math.min(position.x, document.width - crop.width)
                                                    ),
                                                    y: Math.max(
                                                        0,
                                                        Math.min(position.y, document.height - crop.height)
                                                    )
                                                })}
                                                onDragEnd={updateCropFromNode}
                                                onTransformEnd={updateCropFromNode}
                                            />
                                            <Transformer
                                                ref={transformerRef}
                                                rotateEnabled={false}
                                                flipEnabled={false}
                                                anchorSize={10 / view.scale}
                                                borderStroke="#d45c7b"
                                                anchorFill="#fffaff"
                                                anchorStroke="#9d2f5c"
                                                boundBoxFunc={(oldBox, newBox) =>
                                                    newBox.width < 16 || newBox.height < 16 ? oldBox : newBox
                                                }
                                            />
                                        </>
                                    )}
                                </Layer>
                            </Stage>
                        )}
                    </div>
                    <div className="proof-readout">
                        <span>{document ? `${document.width} × ${document.height} px` : ''}</span>
                        <span>{dirty ? '存在未导出的修改' : '已与原片同步'}</span>
                        <div className="actions edit-history">
                            <KeyButton
                                icon="undo"
                                label="撤销一步"
                                disabled={!canUndo || saving}
                                onClick={undo}
                            />
                            <KeyButton
                                icon="redo"
                                label="重做一步"
                                disabled={!canRedo || saving}
                                onClick={redo}
                            />
                            <KeyButton
                                icon="compare"
                                label="按住对比原片"
                                disabled={!sourceImage}
                                onPointerDown={(e) => {
                                    e.currentTarget.setPointerCapture(e.pointerId)
                                    setCompareOriginal(true)
                                }}
                                onPointerUp={() => setCompareOriginal(false)}
                                onLostPointerCapture={() => setCompareOriginal(false)}
                                onKeyDown={(e) => {
                                    if ([' ', 'Enter'].includes(e.key)) {
                                        e.preventDefault()
                                        setCompareOriginal(true)
                                    }
                                }}
                                onKeyUp={() => setCompareOriginal(false)}
                                onBlur={() => setCompareOriginal(false)}
                            />
                        </div>
                    </div>
                </section>
                <aside className="edit-inspector">
                    <h2>{tools.find(([k]) => k === editMode)?.[1]}</h2>
                    {document && (
                        <div className="tool-fields">
                            {editMode === 'filter' && (
                                <>
                                    {[
                                        ['brightness', '明度曝光'],
                                        ['contrast', '反差层次']
                                    ].map(([k, n]) => (
                                        <label key={k}>
                                            {n}
                                            <output>{adjust[k]}%</output>
                                            <Range
                                                label={n}
                                                min={40}
                                                max={160}
                                                value={adjust[k]}
                                                onValue={(v) => setAdjust((a) => ({ ...a, [k]: v }))}
                                            />
                                        </label>
                                    ))}
                                    <Button
                                        kind="btn primary"
                                        icon="check"
                                        onClick={() =>
                                            commit((d) => ({
                                                ...d,
                                                brightness: (adjust.brightness - 100) / 100,
                                                contrast: adjust.contrast - 100
                                            }))
                                        }
                                    >
                                        应用显影调整
                                    </Button>
                                </>
                            )}
                            {editMode === 'pan' && (
                                <>
                                    <label>
                                        检视倍率 <output>{Math.round(view.scale * 100)}%</output>
                                        <Range
                                            label="检视倍率"
                                            min={5}
                                            max={300}
                                            value={view.scale * 100}
                                            onValue={zoom}
                                        />
                                    </label>
                                    <Button icon="expand" onClick={resetView}>
                                        居中适配画幅
                                    </Button>
                                </>
                            )}
                            {editMode === 'turn' && (
                                <div className="tool-grid">
                                    {[
                                        [
                                            '左旋 90°',
                                            'rotate',
                                            () => commit((d) => rotateDocument(d, 'counterclockwise'))
                                        ],
                                        [
                                            '右旋 90°',
                                            'rotate',
                                            () => commit((d) => rotateDocument(d, 'clockwise'))
                                        ],
                                        ['水平镜像', 'flip', () => commit((d) => flipDocument(d, 'x'))],
                                        ['垂直翻转', 'flip', () => commit((d) => flipDocument(d, 'y'))]
                                    ].map(([n, i, cb]) => (
                                        <Button key={n} icon={i} onClick={cb}>
                                            {n}
                                        </Button>
                                    ))}
                                </div>
                            )}
                            {editMode === 'crop' && (
                                <>
                                    <label>
                                        画幅比例
                                        <select
                                            value={cropRatio}
                                            onChange={(e) => {
                                                setCropRatio(+e.target.value)
                                                frame(+e.target.value, cropPct)
                                            }}
                                        >
                                            {[
                                                [1, '1 : 1 方画幅'],
                                                [16 / 9, '16 : 9 宽银幕'],
                                                [0.75, '3 : 4 文库竖版']
                                            ].map(([v, n]) => (
                                                <option value={v} key={n}>
                                                    {n}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                    <label>
                                        取景范围 <output>{cropPct}%</output>
                                        <Range
                                            label="取景范围"
                                            min={25}
                                            max={100}
                                            value={cropPct}
                                            onValue={(v) => {
                                                setCropPct(v)
                                                frame(cropRatio, v)
                                            }}
                                        />
                                    </label>
                                    <Button kind="btn primary" icon="crop" onClick={confirmCrop}>
                                        执行构图裁剪
                                    </Button>
                                </>
                            )}
                            {['draw', 'text'].includes(editMode) && (
                                <>
                                    <label>
                                        色彩选取
                                        <input
                                            type="color"
                                            value={drawColor}
                                            onChange={(e) => setDrawColor(e.target.value)}
                                        />
                                    </label>
                                    {editMode === 'draw' ? (
                                        <label>
                                            笔锋粗细 <output>{drawWidth}</output>
                                            <Range
                                                label="笔刷宽度"
                                                min={2}
                                                max={45}
                                                value={drawWidth}
                                                onValue={setDrawWidth}
                                            />
                                        </label>
                                    ) : (
                                        <label>
                                            题字内容
                                            <input
                                                value={textValue}
                                                maxLength={120}
                                                onChange={(e) => setTextValue(e.target.value)}
                                                placeholder="输入题字后点按画布"
                                            />
                                        </label>
                                    )}
                                    {editingTextId && <Button onClick={applyText}>更新题字</Button>}
                                </>
                            )}
                        </div>
                    )}
                    <div className="inspector-bottom">
                        {allowOverwrite && (
                            <Button
                                kind="text-link"
                                icon="save"
                                disabled={copyOnly || saving || !dirty}
                                onClick={() => setOverwriteDialogOpen(true)}
                            >
                                覆盖原图…
                            </Button>
                        )}
                        <Button kind="text-link" disabled={!dirty || saving} onClick={resetEdits}>
                            重置编辑
                        </Button>
                    </div>
                </aside>
            </div>
            {saveNotice && (
                <div
                    className={`PhotoEditor_notice ${saveNotice.tone}`}
                    role={saveNotice.tone === 'error' ? 'alert' : 'status'}
                >
                    {saveNotice.text}
                    <button type="button" aria-label="关闭提示" onClick={() => setSaveNotice(null)}>
                        ×
                    </button>
                </div>
            )}

            <Dialog
                open={overwriteDialogOpen}
                onClose={() => !saving && setOverwriteDialogOpen(false)}
                maxWidth="sm"
                fullWidth
                className="PhotoEditor_overwriteDialog"
            >
                <DialogTitle>覆盖原始图片？</DialogTitle>
                <DialogContent>
                    <div className="PhotoEditor_warningLead">
                        <WarningAmberIcon />
                        <span>此操作会替换磁盘上的原文件。应用会先写入并验证临时文件，再执行替换。</span>
                    </div>
                    <div className="PhotoEditor_pathLabel">目标文件</div>
                    <code className="PhotoEditor_sourcePath">{sourcePath}</code>
                    <p className="PhotoEditor_metadataWarning">
                        覆盖后，部分拍摄信息和颜色设置可能无法保留。
                    </p>
                </DialogContent>
                <DialogActions>
                    <button type="button" onClick={() => setOverwriteDialogOpen(false)} disabled={saving}>
                        取消
                    </button>
                    <button
                        className="danger"
                        type="button"
                        onClick={() => handleSave('overwrite')}
                        disabled={saving}
                    >
                        {saving ? '正在覆盖…' : '确认覆盖原图'}
                    </button>
                </DialogActions>
            </Dialog>
        </div>
    )
}

export default PhotoEditor
