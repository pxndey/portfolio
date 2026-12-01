import { useEffect, useRef } from 'react'
import { onIdle } from '../lib/idle'

const TRACKS = [
  { name: 'Monza', d: 'M218.372 50.509c17.128-1.458 28.349-2.045 40.274-3.238 15.54-1.554 34.447-8.547 48.692-12.432s36.52-11.266 52.578-18.518c6.232-2.814 20.46 2.978 21.497 16.187s3.53 38.46 4.014 45.973c.518 8.029.022 9.198-4.532 11.655-9.842 5.31-36.238 19.593-46.102 25.511-14.893 8.936-29.225 17.864-38.592 26.03-10.1 8.806-73.808 64.464-80.376 70.319-11.914 10.619-26.073 27.195-27.627 43.253-.53 5.482-21.144 197.985-23.05 214.064-1.814 15.28-17.221 18.9-29.268 11.784-24.994-14.763-21.878-47.89-20.85-65.527.907-15.54 23.947-284.185 25.512-301.088 1.804-19.481 7.9-39.11 33.93-52.707 14.167-7.4 25.64-9.712 43.9-11.266z' },
  { name: 'Silverstone', d: 'M195.761 247.012c2.65-3.621 2.45-9.073-1.143-11.827-.985-.756-4.246-2.917-10.125-7.616-2.025-1.618-3.07-3.718-3.386-8.418a56836.548 56388.169 0 0 0-3.592-52.948c-.63-9.231 3.133-17.45 11.605-22.454 5.622-3.32 17.745-11.375 29.236-19.147 3.838-2.596 8.509-7.627 9.25-13.366.65-5.024-2.241-10.75-4.245-13.772-4.083-6.157-9.642-14.092-15.352-22.36-6.042-8.749-18.127-5.022-18.944 4.375-.816 9.398-.899 12.315-1.306 17.985-.25 3.466-7.266 17.717-20.74 12.8-14.209-5.185-7.879-20.646-7.325-21.701 7.289-13.886 15.623-29.211 20.505-37.048 9.58-15.378 25.704-25.296 39.407-26.584 18.918-1.78 76.238-6.805 105.635-9.258 2.916-.243 5.556-.498 7.862-.65 7.843-.516 21.346 4.846 24.828 16.658 8.165 27.706 12.927 43.496 14.332 67.407 1.268 21.603 2.42 42.276 2.652 49.736.278 8.92 1.883 13.375 9.635 24.627.68.984 1.461 2.099 2.315 3.333 2.182 3.148 3.237 7.36-.246 16.434-3.793 9.88-9.555 20.467-9.146 29.812.546 12.475 4.326 13.683 9.364 19.66 10.017 11.882 7.185 25.707-4.621 32.755-4.322 2.58-8.563 4.969-12.364 7.211-9.436 5.57-13.513 9.501-18.29 19.28-12.957 26.518-83.893 152.682-99.076 173.203-12.588 17.013-38.433 10.532-43.659-6.643-1.42-4.666-16.259-30.393-20.577-34.403-10.234-9.505-16.766-16.417-20.25-21.17-3.42-4.668-7.676-9.398-13.882-17.337-2.815-3.6-6.621-5.117-10.615-.81-7.513 8.101-8.982 9.56-16.478 8.671-2.76-.326-4.747-1.608-6.723-3.493l-5.65-5.395c-10.545-10.067-10.043-28.776 1.414-43.746 10.997-14.365 52.26-67.725 59.228-76.475 4.452-5.589 13.118-17.28 20.467-27.326z' },
  { name: 'Monaco', d: 'M118.672 246.697c-5.126.772-6.976 2.386-9.828 7.298-4.574 7.88-9.169 18.167-11.384 27.29-2.48 10.215-2.821 25.491-1.944 39.357.443 7.016 2.223 10.014 8.222 12.014 7.151 2.381 8.317 2.482 9.923 9.778 1.606 7.299 6.373 33.275 8.027 42.326 1.185 6.478 2.037 8.888-3.796 11.674-6.42 3.064-12.258 6.785-11.09 11.893 1.167 5.107 8.92 24.359 11.894 30.355 4.816 9.707 11.821 19.702 15.324 23.495 4.073 4.416 11.639 3.49 14.594 2.701 7.954-2.116 12.707-.103 14.083 5.546 1.314 5.4.066 8.502-3.355 9.587-3.697 1.164-6.157 1.561-9.705 2.31-9.404 1.983-18.611 2.618-27.51 2.407-4.23-.102-4.817-.293-4.235-5.547.442-3.957.439-9.488-3.793-14.01-3.314-3.545-10.215-13.721-16.052-28.46-9.462-23.894-16.927-48.48-19.12-59.98-2.917-15.324-5.408-36.059-6.419-49.62-1.898-25.394-.925-45.872 3.209-55.75 5.254-12.553 6.421-17.076 5.984-21.017-.876-7.878-.354-10.939 4.231-12.405 14.156-4.523 27.292-4.23 37.362-5.837 10.068-1.604 27.065-4.483 33.566-6.422 8.319-2.48 23.363-7.208 36.484-9.34 11.675-1.896 21.747-3.065 32.692-8.319 6.179-2.965 21.745-11.09 28.313-13.135 6.567-2.042 18.665-4.595 25.684-6.128 8.028-1.753 17.178-3.11 23.934-4.523 9.297-1.947 25.054-13.08 27.39-27.828 2.529-15.955-2.556-24.52-12.843-33.663-7.005-6.228-11.628-11.628-12.649-15.42-1.98-7.363.472-12.339 3.794-16.929 4.962-6.86 50.497-67.862 53.855-72.095s6.42-3.649 9.925-.876c3.499 2.774 7.395 5.417 7.004 10.362-.437 5.546-.513 9.925 1.753 13.573 2.625 4.233 3.356 5.108 6.568 9.486 2.13 2.906 3.94 5.692 5.108 9.487 1.094 3.555 6.088 5.129 8.9 2.625 2.625-2.335 3.065-6.568-.874-9.485-1.632-1.209-3.571-2.5-5.255-5.108-2.92-4.525-5.402-7.88-7.15-10.654-1.386-2.198-3.123-10.999 2.77-12.699 8.61-2.48 19.558-5.837 25.247-7.588 2.711-.833 11.094-.145 11.094 8.319s-.293 17.803-1.166 25.83c-.394 3.589-3.474 47.58-22.137 77.399-23.073 36.859-62.122 63.31-70.733 68.106-19.555 10.896-39.582 17.907-46.408 19.654-12.552 3.21-28.215 4.473-42.617 6.42-3.52.476-5.285 3.86-5.06 5.45.584 4.088-.944 5.196-4.474 5.838-8.563 1.558-10.703 2.724-12.454-.388-1.796-3.191-3.077-2.418-7.785-1.753-15.177 2.142-86.444 12.794-97.098 14.399z' },
  { name: 'COTA', d: 'M463.201 42.551c-3.095-4.166-9.585-4.959-13.542-1.491-105.774 92.51-189.942 140.467-271.342 186.844l-1.43.818a8.79 8.79 0 0 0-4.448 7.319 8.87 8.87 0 0 0 3.861 7.726c10.004 6.86 18.037 11.893 24.491 15.937 9.44 5.913 15.39 9.643 19.06 13.81l-12.113 5.437c-1.335.598-2.524.903-3.537.903-1.238 0-2.939-.402-5.131-3.54l-4.563-6.535a13.1 13.1 0 0 0-5.448-4.483l-11.76-5.206a13.07 13.07 0 0 0-9.396-.459l-11.38 3.769c-3.1 1.023-5.339 3.555-5.99 6.772a9.12 9.12 0 0 0 2.897 8.64c6.81 5.996 14.065 10.876 21.083 15.595 7.814 5.256 15.205 10.224 20.324 15.78 1.003 1.77 5.673 10.775 4.745 22.995a9.66 9.66 0 0 1-2.139 5.317c-3.422 4.198-9.976 11.888-15.405 16.219a9.1 9.1 0 0 1-3.476 1.72c-2.734.69-8.336 1.847-15.156 1.847a58 58 0 0 1-9.102-.709c-.999-.161-2.029-.56-3.066-1.183l-47.373-28.484c-5.617-3.377-13.355-2.265-17.802 2.544l-48.214 52.06a10.69 10.69 0 0 0-2.47 10.18c1 3.624 3.746 6.404 7.344 7.44l211.465 60.794c.8.23 1.623.349 2.44.349h.004c3.202 0 6.146-1.782 7.68-4.652 1.537-2.871 1.379-6.22-.42-8.954-4.86-7.388-12.923-18.609-23.722-30.107-15.686-16.704-17.69-29.534-6.913-44.286 8.675-11.876 21.268-28.367 28.003-37.141a19.36 19.36 0 0 0 4.016-11.282l.466-15.142a19.58 19.58 0 0 1 6.562-14.018l.715-.63c7.37-6.527 10.504-16.54 8.18-26.134l-3.371-13.905c-.474-1.951-.171-4.007.844-5.789 2.62-4.578 8.053-13.095 15.02-18.7 1.572-1.26 3.69-1.957 5.968-1.957l26.805 1.295.957.022c8.28 0 15.724-5.263 18.53-13.093l8.343-23.295c1.584-4.427 5.797-7.398 10.481-7.398 1.941 0 3.789.498 5.5 1.482l7.665 4.404c3.18 1.826 7.308 1.64 10.303-.463l40.179-28.161a14.04 14.04 0 0 0 5.38-7.511L464.63 50.736c.84-2.853.317-5.836-1.428-8.185z' },
  { name: 'Bahrain', d: 'M68.857 109.34c-1.98-.53-3.647-.987-4.549-.987-1.902 0-3.821.32-5.627.838-1.666.479-3.836.86-4.788 2.155-1.483 2.016-1.979 5.116-2.515 7.78-1.18 5.874-1.795 11.885-2.634 17.835-3.311 23.494-6.642 46.988-9.816 70.5-3.45 25.563-6.723 51.15-10.058 76.727-1.534 11.768-3.15 23.527-4.548 35.31-.478 4.017-1.103 8.073-1.078 12.09.016 2.565.37 5.22 1.196 7.66 3.525 10.408 8.21 20.507 11.854 30.882.546 1.555.822 3.297.718 4.907-.096 1.462-.422 3.124-1.317 4.308-4.652 6.157-10.14 11.88-15.324 17.716-1.481 1.666-3.664 2.95-4.67 4.788-.63 1.154-.58 2.898-.239 4.19.376 1.42.951 3.774 2.394 3.95 9.69 1.18 20.673.092 31.008.118 48.887.133 97.773.491 146.66.36 84.963-.227 169.98-.364 254.888-1.436a32.795 32.788 0 0 0 10.536-1.915c7.354-2.635 15.281-5.503 21.55-9.576 1.713-1.114 2.137-3.933 2.394-5.985.223-1.779-.053-3.894-.959-5.505-6.637-11.835-14.522-23.175-21.668-34.833-9.535-15.553-18.94-31.186-28.375-46.8-22.77-37.69-45.192-75.597-68.242-113.115-10.312-16.785-20.689-33.64-31.845-49.792-.558-.808-.324-.595-1.512-1.886-3.536-3.84-8.46-8.026-12.855-10.683-16.197-9.792-32.104-18.355-48.847-26.931-2.573-1.318-5.887-1.893-8.62-1.437-3.014.502-5.865 2.671-8.62 4.309-3.15 1.873-5.808 5.445-9.098 6.225-2.776.657-6.415-.573-9.099-1.916-2.744-1.371-4.633-4.354-7.184-6.223-4.633-3.397-9.123-7.48-14.366-9.576-5.93-2.372-12.723-3.607-19.156-3.83-7.295-.255-15.301-.262-22.029 2.394-11.47 4.526-21.579 13-32.564 19.15-8.969 5.022-17.917 10.517-27.296 14.364-3.072 1.26-6.885 1.647-10.057.958-4.171-.907-8.19-3.476-11.972-5.745-4.997-2.998-16.411-9.933-21.67-11.342z' },
  { name: 'Interlagos', d: 'M168.19 59.762c-16.114 7.476-29.008 15.488-36.8 22.601-10.26 9.365-14.207 19.442-17.261 31.965-3.582 14.692-14.815 58.691-21.82 88.794-3.42 14.69-3.745 32.448-.163 47.948 3.58 15.498 43.15 169.836 46.733 185.82 3.756 16.752 19.507 36.778 37.451 41.166 25.078 6.135 64.972 8.073 79.465 5.974 18.865-2.732 43.7-17.388 58.295-70.874 14.98-54.889 87.932-317.553 94.77-343.223 6.435-24.153-6.813-54.08-44.291-54.89-37.288-.808-43.476 10.817-49.013 21.793-5.536 10.98-19.704 39.07-36.313 71.037-4.203 8.087-7.389 14.73-12.213 20.662-13.515 16.63-62.203 77.008-76.859 95.09-6.641 8.196-16.401 12.908-27.193 14.207-10.748 1.292-26.662 15.076-20.029 35.196 2.767 8.394 12.05 12.913 19.213 12.591 10.903-.49 21.168-4.842 30.614-18.082 19.691-27.6 69.531-95.089 78.65-106.388 9.12-11.302 32.079-23.895 56.016-18.728 28.278 6.103 33.408 23.431 30.287 35.518-3.42 13.239-59.414 218.597-64.322 236.348-11.56 41.816-54.909 53.186-84.021 38.425-42.664-21.634-44.565-80.347-26.706-98.158 27.195-27.122 70.02-69.58 90.374-90.083 18.612-18.749 22.472-39.553 7.491-49.4-13.253-8.712-29.53-10.704-46.898 15.82-12.05 18.406-22.868 34.661-35.172 52.631-12.05 17.597-26.396 23.154-37.29 22.924-22.959-.484-33.96-13.929-40.22-45.85-3.418-17.436-6.076-35.066-7.49-44.88-1.79-12.43 9.77-19.535 25.727-5.813 12.034 10.35 24.1 8.556 30.287-3.068 4.829-9.07 3.258-15.174-2.932-21.632-8.485-8.857-19.54-20.02-23.448-24.38-3.12-3.481-6.675-9.523-8.142-14.852-1.311-4.764-4.56-17.274-6.675-26.476-1.744-7.58 11.233-15.498 18.236-6.62 8.348 10.586 16.688 20.277 26.054 28.9 18.238 16.79 45.882 19.734 65.787-11.947 23.122-36.81 29.798-47.465 35.5-57.796 7.058-12.795 7-29.22-11.074-37.132-15.327-6.707-27.103-4.644-36.964-.323-15.467 6.78-42.335 18.08-57.641 25.185z' },
  { name: 'Baku', d: 'M461.985 52.498 427.394 15.65c-3.674-3.909-10.434-4.21-14.453-.63l-98.434 87.727a83 83 0 0 0-3.262 3.058l-55.24 54.7a9.213 9.213 0 0 0-.242 12.906l15.572 16.582-18.27 16.566c-1.063.881-26.136 21.765-34.667 38.79-1.974 3.93-1.146 8.64 2.045 11.714a45 45 0 0 0 3.35 2.958l-47.098 75.377-25.425-30.368c-2.763-3.263-7.588-4.394-11.524-2.719l-1.804.803c-2.22 1.013-2.73 1.288-4.08.951-2.582-.609-5.4-.148-7.242.28-.68.16-1.322.31-1.7.31-.625 0-1.793-1.194-2.133-1.56l-5.74-6.115c-3.477-3.693-9.843-4.013-13.653-.684-17.545 15.244-59.138 52.416-66.486 68.325-.838 1.81-1.326 3.803-1.441 5.926-.165 2.864-.658 12.69-.324 18.97.104 1.86.143 4.261.192 6.916.137 7.976.312 17.902 2.127 24.071 2.254 7.65 4.863 14.312 8.728 22.269 2.402 4.961 6.448 14.454 9.42 21.538.674 1.617.992 3.316.943 5.054l-.066 2.435c-.137 4.865 3.625 8.98 8.57 9.368l83.663 6.508.89.034c5.8 0 10.735-4.45 11.223-10.126.844-9.697 2.604-27.435 4.88-37.27a16 16 0 0 1 1.37-3.752l21.86-42.87c4.546-8.921 8.845-17.35 6.41-28.585l-.164-.776c-1.294-5.958-.203-12.09 3.07-17.266l45.974-72.76a11 11 0 0 1 1.848-2.208L461.399 68.564c4.633-4.27 4.896-11.48.586-16.066z' },
  { name: 'Hungaroring', d: 'M74.398 331.795c-14.854-11.646-11.866-25.197-4.554-34.685 9.916-12.866 22.534-11.925 27.779-8.188a240 240 0 0 1 4.263 3.13c13.9 10.388 45.83 35.422 64.042 49.582 7.362 5.724 18.887 4.99 24.237-.624 7.343-7.703 9.128-14.348 3.778-24.329-3.7-6.903-13.536-24.953-18.572-34.934-1.558-3.086-2.266-6.417-1.826-10.145.291-2.46.174-6.775 16.464-7.476 8.219-.354 11.479-2.145 13.692-7.018 2.125-4.679.782-8.73-5.666-17.077-5.79-7.497-6.721-7.76-2.49-16.426 11.556-23.685 25.202-51.727 32.709-67.556 3.413-7.195 10.004-16.648 13.22-20.898 4.25-5.615 10.545-13.568 15.267-19.495 3.084-3.87 3.815-7.38 2.36-12.632-2.676-9.67-13.243-46.313-15.738-54.74-3.462-11.697-1.705-22.81 8.184-29.163 8.499-5.46 18.414-4.679 24.237-1.404 7.606 4.278 8.027 4.524 12.748 7.33 4.722 2.808 11.863 8.67 15.423 12.32 8.971 9.202 31.792 33.219 40.606 42.889 3.88 4.255 3.623 6.55.16 10.293-3.465 3.742-7.333 6.797-5.353 14.503 2.206 8.577 11.18 42.886 13.383 49.749s7.562 11.755 16.053 12.477c11.017.936 18.883 1.737 24.237 2.34 13.85 1.558 20.145 12.426 18.572 23.08-1.889 12.788-5.768 39.62-6.924 47.254-1.889 12.477.157 20.118 6.138 29.163s14.478 21.366 20.775 30.41c5.362 7.704 7.092 22.911-.63 31.816-3.914 4.513-20.899 23.731-39.262 44.454-1.685 1.901-10.035 11.412-11.417 12.78-4.486 4.445-9.196-1.214-19.83-.702-19.36.936-55.952 2.106-66.812 2.574-9.202.396-14.2 1.484-18.913-1.92a431.153 427.224 0 0 0-4.303-3.072c-4.566-3.218-14.48-3.43-19.515 2.184s-5.203 17.246 1.1 22.145c8.028 6.238 33.443 26.143 41.08 32.283 10.859 8.734 12.026 23.507 4.72 32.75-7.395 9.357-20.302 16.22-38.088 2.34-7.05-5.503-116.411-91.324-185.334-145.362z' },
  { name: 'Las Vegas', d: 'M44.554 308.699c5.621 2.881 52.896 30.75 61.836 35.774 7.261 4.082 18.085 9.124 31.856 14.165 21.976 8.045 37.495 12.32 56.449 15.126 21.08 3.122 32.091 4.52 44.738 5.282 7.963.48 26.891.171 58.557.96 57.855 1.441 148.06 2.882 150.61 2.882 1.873 0 3.123-.801 3.279-4.322.19-4.316 1.534-7.813 4.216-10.564 2.681-2.75 7.964-8.563 7.964-11.284 0-8.248.702-133.012.937-151.02.148-11.395-2.811-30.251-16.865-41.536-7.364-5.914-39.35-33.613-46.612-40.575-3.316-3.18-9.106-1.364-11.711 2.64-4.685 7.203-4.758 15.367 6.324 27.131 6.559 6.963 12.184 12.623 7.73 23.53-4.216 10.323-13.351 20.648-37.711 20.648-13.743 0-151.305.48-159.745.48-3.747 0-9.135-5.509-9.135-9.364 0-4.162-.234-19.048-.234-31.212 0-13.605-11.009-40.096-35.368-40.096-4.222 0-9.37-1.2-9.135 4.562.331 8.16-5.856 9.844-11.712 7.203-4.23-1.908-8.891-4.78-11.946-6.723-6.075-3.864-10.956 2.726-11.243 12.965-.61 21.762-2.012 52.195-2.576 64.345-1.171 25.21-10.557 39.821-32.09 44.658-24.09 5.41-34.476 14.223-40.025 26.134-4.714 10.12-6.23 20.945-7.742 29.763-1.655 9.648 7.227 7.357 9.354 8.448z' },
]

const TRACE_DURATION = 2600
const FADE_DURATION = 900
const TAIL_LENGTH = 0.35
const TRACK_SCALE = 320
// Diagonal drift per cycle - same direction as the body dot grid (gridDrift)
const DRIFT_DISTANCE = 90
const CYCLE_DURATION = TRACE_DURATION + FADE_DURATION

export default function F1Background() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let raf: number
    let visible = true
    let windowFocused = true

    // --accent-color follows the active theme (random F1 in dark, GTA pink in
    // light), so cache it and refresh when the root attributes change.
    const readAccent = () =>
      getComputedStyle(document.documentElement).getPropertyValue('--accent-color').trim() ||
      '#646cff'
    let accent = readAccent()
    const reReadAccent = () => {
      accent = readAccent()
    }

    const svgNS = 'http://www.w3.org/2000/svg'
    const tmpSvg = document.createElementNS(svgNS, 'svg')
    tmpSvg.setAttribute('width', '0')
    tmpSvg.setAttribute('height', '0')
    tmpSvg.style.position = 'absolute'
    tmpSvg.style.visibility = 'hidden'
    document.body.appendChild(tmpSvg)

    type TrackData = {
      pts: Array<[number, number]>
      bbox: { x: number; y: number; w: number; h: number }
    }

    // Sample paths lazily instead of doing all 10 tracks up front. Each track
    // only needs enough points to look smooth at this display size, and a
    // dense getPointAtLength() pass was blocking the main thread for seconds.
    const MAX_SAMPLES = 360
    const trackData: Array<TrackData | undefined> = []

    const sampleTrack = (index: number): TrackData => {
      const cached = trackData[index]
      if (cached) return cached

      const pathEl = document.createElementNS(svgNS, 'path')
      pathEl.setAttribute('d', TRACKS[index].d)
      tmpSvg.appendChild(pathEl)
      const len = pathEl.getTotalLength()
      const samples = Math.min(MAX_SAMPLES, Math.max(180, Math.round(len / 6)))
      const pts: Array<[number, number]> = []
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
      for (let i = 0; i <= samples; i++) {
        const p = pathEl.getPointAtLength((i / samples) * len)
        pts.push([p.x, p.y])
        if (p.x < minX) minX = p.x
        if (p.y < minY) minY = p.y
        if (p.x > maxX) maxX = p.x
        if (p.y > maxY) maxY = p.y
      }
      tmpSvg.removeChild(pathEl)

      const data = { pts, bbox: { x: minX, y: minY, w: maxX - minX, h: maxY - minY } }
      trackData[index] = data
      return data
    }

    const getTrack = (index: number) => {
      const data = trackData[index]
      return data ?? sampleTrack(index)
    }

    const mapPt = (
      pt: [number, number] | undefined,
      td: TrackData,
      cx: number,
      cy: number,
      scale: number,
    ): [number, number] => {
      if (!pt) return [cx, cy]
      const span = Math.max(td.bbox.w, td.bbox.h) || 1
      const nx = (pt[0] - td.bbox.x) / span
      const ny = (pt[1] - td.bbox.y) / span
      return [cx + (nx - 0.5) * scale, cy + (ny - 0.5) * scale]
    }

    let currentTrack = Math.floor(Math.random() * TRACKS.length)
    let nextTrack = -1
    let cancelPresample: (() => void) | undefined
    let phaseStart = performance.now()
    let cycleStart = phaseStart
    let placement = { x: 0, y: 0, vx: DRIFT_DISTANCE, vy: DRIFT_DISTANCE }

    type Phase = 'trace' | 'fade'
    let phase: Phase = 'trace'

    const pickNextIndex = () => {
      let next = Math.floor(Math.random() * TRACKS.length)
      while (next === currentTrack && TRACKS.length > 1)
        next = Math.floor(Math.random() * TRACKS.length)
      return next
    }

    // Sample the next track while the current one fades out, so the switch
    // never stalls the animation.
    const presample = (index: number) => {
      cancelPresample?.()
      cancelPresample = onIdle(() => {
        cancelPresample = undefined
        sampleTrack(index)
      }, 800)
    }

    // Random on-screen position; drifts diagonally (with the dot grid) over the cycle
    const place = () => {
      const w = window.innerWidth
      const h = window.innerHeight
      const margin = TRACK_SCALE * 0.6
      const x = margin >= w / 2 ? w / 2 : margin + Math.random() * (w - margin * 2)
      const y = margin >= h / 2 ? h / 2 : margin + Math.random() * (h - margin * 2)
      return { x, y, vx: DRIFT_DISTANCE, vy: DRIFT_DISTANCE }
    }

    const resize = () => {
      const dpr = window.devicePixelRatio || 1
      canvas.width = window.innerWidth * dpr
      canvas.height = window.innerHeight * dpr
      canvas.style.width = window.innerWidth + 'px'
      canvas.style.height = window.innerHeight + 'px'
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const draw = (now: number) => {
      // Skip all drawing when the tab is hidden or user prefers reduced motion -
      // no point paying for canvas work that can't be seen.
      if (!visible || document.hidden || !windowFocused) {
        raf = 0
        return
      }

      const w = window.innerWidth
      const h = window.innerHeight

      // Only clear the small region the current trail can occupy - NEVER the whole
      // viewport. A full-viewport clear + repaint every frame was the main lag source.
      const cxMin = Math.min(placement.x, placement.x + placement.vx)
      const cyMin = Math.min(placement.y, placement.y + placement.vy)
      const span = TRACK_SCALE + Math.abs(placement.vx) + TRACK_SCALE / 2
      ctx.clearRect(cxMin - TRACK_SCALE / 2 - 12, cyMin - TRACK_SCALE / 2 - 12, span, span)

      const elapsed = now - phaseStart

      let progress: number
      let alphaMul = 1

      if (phase === 'trace') {
        progress = Math.min(elapsed / TRACE_DURATION, 1)
        if (progress >= 1) {
          phase = 'fade'
          phaseStart = now
          nextTrack = pickNextIndex()
          presample(nextTrack)
        }
      } else {
        progress = 1
        alphaMul = Math.max(1 - elapsed / FADE_DURATION, 0)
        if (alphaMul <= 0) {
          currentTrack = nextTrack !== -1 ? nextTrack : pickNextIndex()
          nextTrack = -1
          cancelPresample?.()
          cancelPresample = undefined
          placement = place()
          phase = 'trace'
          phaseStart = now
          cycleStart = now
          progress = 0
        }
      }

      const td = getTrack(currentTrack)

      if (alphaMul > 0) {
        // Drift diagonally with the dot grid over the course of the cycle
        const cycleFrac = Math.min((now - cycleStart) / CYCLE_DURATION, 1)
        const cx = placement.x + placement.vx * cycleFrac
        const cy = placement.y + placement.vy * cycleFrac

        const headIdx = Math.min(Math.floor(progress * (td.pts.length - 1)), td.pts.length - 1)
        const tailIdx = Math.max(0, Math.floor((progress - TAIL_LENGTH) * (td.pts.length - 1)))

        // Draw the traced portion as a comet trail (bright head, fading tail).
        // No full-track outline - only the moving streak is ever visible.
        const segments = 18
        const segSpan = headIdx - tailIdx
        for (let s = 0; s < segments; s++) {
          const startFrac = s / segments
          const endFrac = (s + 1) / segments
          const si = Math.min(tailIdx + Math.floor(startFrac * segSpan), td.pts.length - 1)
          const ei = Math.min(tailIdx + Math.floor(endFrac * segSpan), td.pts.length - 1)
          if (ei <= si) continue

          ctx.beginPath()
          const [sx0, sy0] = mapPt(td.pts[si], td, cx, cy, TRACK_SCALE)
          ctx.moveTo(sx0, sy0)
          for (let j = si + 1; j <= ei; j++) {
            const [sx, sy] = mapPt(td.pts[j], td, cx, cy, TRACK_SCALE)
            ctx.lineTo(sx, sy)
          }
          ctx.strokeStyle = accent
          ctx.globalAlpha = alphaMul * (0.06 + endFrac * 0.16)
          ctx.lineWidth = 1.5 + endFrac * 0.5
          ctx.lineCap = 'round'
          ctx.lineJoin = 'round'
          ctx.stroke()
        }

        // Head dot ("car") - parks at the end of the lap while the trail fades
        const [hx, hy] = mapPt(td.pts[headIdx], td, cx, cy, TRACK_SCALE)
        ctx.beginPath()
        ctx.arc(hx, hy, 3, 0, Math.PI * 2)
        ctx.fillStyle = accent
        ctx.globalAlpha = alphaMul * 0.35
        ctx.fill()
      }

      ctx.globalAlpha = 1

      raf = requestAnimationFrame(draw)
    }

    resize()
    placement = place()
    raf = requestAnimationFrame(draw)
    window.addEventListener('resize', resize)

    // Pause the animation loop entirely while the tab/window is out of focus -
    // don't just draw a wasted frame, stop scheduling anything.
    const onVisibility = () => {
      visible = !document.hidden
      windowFocused = document.hasFocus()
      // Re-cache accent on visibility restore in case the theme changed serverside.
      reReadAccent()

      if (visible && windowFocused) {
        // Re-baseline the phase so the trail restarts fresh instead of catching up a big jump
        phase = 'trace'
        phaseStart = performance.now()
        cycleStart = phaseStart
        if (!raf) raf = requestAnimationFrame(draw)
      } else {
        cancelAnimationFrame(raf)
        raf = 0
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('focus', onVisibility)
    window.addEventListener('blur', onVisibility)

    // Theme toggles swap --accent-color on <html>; keep the track lines in sync.
    const themeObserver = new MutationObserver(reReadAccent)
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'style'],
    })

    return () => {
      cancelAnimationFrame(raf)
      cancelPresample?.()
      document.body.removeChild(tmpSvg)
      themeObserver.disconnect()
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('focus', onVisibility)
      window.removeEventListener('blur', onVisibility)
    }
  }, [])

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 0,
      }}
    />
  )
}
