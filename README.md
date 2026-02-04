# Cook County Property Tax Analysis Tool

A professional web application for analyzing Cook County property tax assessments with income approach calculations and data scraping from Cook County's open data APIs.

## Features

- **Current Tax Analysis**: Scrapes assessment data from Cook County's public databases
- **Income Approach Analysis**: Calculates assessments based on potential gross income, vacancy, expenses, and cap rates
- **Purchase Price Analysis**: Optional comparison against purchase prices
- **Automated Report Generation**: Creates professional narrative tax assessment reports
- **Multiple PIN Support**: Analyze single or multiple properties simultaneously

## Architecture

The application consists of two parts:

1. **Backend (Node.js/Express)**: API proxy server that handles data fetching from Cook County APIs
2. **Frontend (React)**: User interface for data entry and report display

## Prerequisites

- Node.js (version 14 or higher)
- npm or yarn package manager

## Backend Setup

### 1. Install Dependencies

```bash
npm install
```

This will install:
- `express`: Web server framework
- `cors`: Enable cross-origin requests
- `axios`: HTTP client for API requests

### 2. Start the Backend Server

**Development mode (with auto-reload):**
```bash
npm run dev
```

**Production mode:**
```bash
npm start
```

The server will start on `http://localhost:3001`

### 3. Verify Backend is Running

Open your browser and navigate to:
```
http://localhost:3001/health
```

You should see:
```json
{
  "status": "ok",
  "message": "Cook County Tax Analysis API Server"
}
```

## Backend API Endpoints

### `GET /health`
Health check endpoint

### `GET /api/assessment/:pin`
Fetch assessment data for a specific PIN

**Example:**
```
GET http://localhost:3001/api/assessment/14174090190000
```

### `GET /api/commercial/:pin`
Fetch commercial valuation data for a specific PIN

**Example:**
```
GET http://localhost:3001/api/commercial/14174090190000
```

### `GET /api/property/:pin`
Fetch both assessment and commercial data in one call

**Example:**
```
GET http://localhost:3001/api/property/14174090190000
```

### `POST /api/properties/batch`
Batch fetch data for multiple PINs

**Request Body:**
```json
{
  "pins": ["14174090190000", "14174090200000"]
}
```

## Frontend Setup

### 1. Running the React Component

The React component (`tax-analysis.jsx`) can be run in several ways:

**Option A: Using Create React App**

1. Create a new React app:
```bash
npx create-react-app cook-county-tax-app
cd cook-county-tax-app
```

2. Replace the contents of `src/App.js` with the contents of `tax-analysis.jsx`

3. Install Lucide React icons:
```bash
npm install lucide-react
```

4. Start the development server:
```bash
npm start
```

The app will open at `http://localhost:3000`

**Option B: Using Vite (faster)**

1. Create a new Vite project:
```bash
npm create vite@latest cook-county-tax-app -- --template react
cd cook-county-tax-app
```

2. Replace the contents of `src/App.jsx` with the contents of `tax-analysis.jsx`

3. Install dependencies:
```bash
npm install
npm install lucide-react
```

4. Start the development server:
```bash
npm run dev
```

**Option C: Standalone HTML (for testing)**

You can also embed the React component in a standalone HTML file with CDN links to React.

## Configuration

### Backend Port

The backend runs on port `3001` by default. To change this:

1. Edit `server.js` or set an environment variable:
```bash
PORT=5000 npm start
```

### API Base URL

The frontend connects to the backend at `http://localhost:3001` by default. 

If you change the backend port, update the `API_BASE_URL` constant in `tax-analysis.jsx`:

```javascript
const API_BASE_URL = 'http://localhost:5000'; // Change to your backend URL
```

## Usage

1. **Start the backend server** (see Backend Setup)
2. **Start the frontend application** (see Frontend Setup)
3. **Enter a PIN** (Property Identification Number) in the input field
4. **Select analysis type**:
   - Check "Analyze Current Taxes" to fetch existing assessment data
   - Check "Perform Income Approach Analysis" to calculate based on income data
5. **Fill in required fields** (if using Income Approach)
6. **Click "Generate Analysis Report"**
7. **Review the generated report** with tax calculations and narratives

## Important Notes

### Tax Rate Data

The application currently uses a **placeholder tax rate of 7.5%** for calculations. 

To use actual tax rates:
1. You mentioned providing a "Tax Rate PDF"
2. You'll need to extract the mapping of neighborhood codes to tax rates
3. Create a lookup table or API endpoint that maps neighborhood codes to their corresponding tax rates
4. Update the `handleAnalyze` function to use the actual tax rate based on the property's neighborhood code

### Equalization Factor

The current equalization factor is set to **3.0355** (2024). Update this value in `tax-analysis.jsx` when it changes:

```javascript
const EQUALIZATION_FACTOR = 3.0355;
```

## Troubleshooting

### Backend Issues

**Error: "Cannot find module"**
```bash
npm install
```

**Port already in use**
```bash
# Kill the process using port 3001
lsof -ti:3001 | xargs kill -9

# Or use a different port
PORT=3002 npm start
```

### Frontend Issues

**CORS errors**
- Make sure the backend server is running
- Verify the `API_BASE_URL` in the frontend matches your backend URL
- Check that the backend has CORS enabled (it should be by default)

**Network timeout**
- Verify your internet connection
- Check if Cook County's APIs are accessible
- The backend logs will show API request details

**No data returned**
- Verify the PIN is valid (14 digits)
- Check the backend console logs for error messages
- Some PINs may not have commercial valuation data (this is normal)

## Data Sources

This application fetches data from:

1. **Cook County Assessor Assessed Values**
   - API: `https://datacatalog.cookcountyil.gov/resource/uzyt-m557.json`
   - Fields: pin, year, township_name, mailed_tot, certified_tot, board_tot

2. **Cook County Commercial Valuation Data**
   - API: `https://datacatalog.cookcountyil.gov/resource/csik-bsws.json`
   - Fields: pins, year, township, address, pgi, vacancy, egi, exp, noi, caprate

## Development

### Project Structure

```
.
├── server.js              # Backend Express server
├── package.json           # Backend dependencies
├── tax-analysis.jsx       # Frontend React component
└── README.md             # This file
```

### Adding Features

To extend the application:

1. **Add new API endpoints**: Edit `server.js`
2. **Modify calculations**: Update the calculation functions in `tax-analysis.jsx`
3. **Change styling**: Modify the inline styles in the React component
4. **Add tax rate lookup**: Create a new endpoint in the backend and integrate it

## License

MIT

## Support

For issues or questions about Cook County's data, visit:
- Cook County Data Portal: https://datacatalog.cookcountyil.gov/
- Cook County Assessor: https://www.cookcountyassessor.com/
