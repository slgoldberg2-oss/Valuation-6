const express = require('express');
const cors = require('cors');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Cook County Tax Analysis API Server' });
});

// Fetch assessment data for a PIN
app.get('/api/assessment/:pin', async (req, res) => {
  try {
    const { pin } = req.params;
    
    console.log(`Fetching assessment data for PIN: ${pin}`);
    
    // Cook County Assessor Assessed Values API
    const url = `https://datacatalog.cookcountyil.gov/resource/uzyt-m557.json?pin=${pin}&$order=year DESC&$limit=10`;
    
    const response = await axios.get(url, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'TaxAnalysisApp/1.0'
      }
    });
    
    console.log(`Successfully fetched ${response.data.length} records for PIN ${pin}`);
    
    res.json({
      success: true,
      data: response.data,
      pin: pin
    });
    
  } catch (error) {
    console.error('Error fetching assessment data:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch assessment data',
      message: error.message
    });
  }
});

// Fetch commercial valuation data for a PIN
app.get('/api/commercial/:pin', async (req, res) => {
  try {
    const { pin } = req.params;
    
    console.log(`Fetching commercial data for PIN: ${pin}`);
    
    // Cook County Commercial Valuation Data API
    const url = `https://datacatalog.cookcountyil.gov/resource/csik-bsws.json?pins=${pin}&$order=year DESC&$limit=10`;
    
    const response = await axios.get(url, {
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'TaxAnalysisApp/1.0'
      }
    });
    
    console.log(`Successfully fetched ${response.data.length} commercial records for PIN ${pin}`);
    
    res.json({
      success: true,
      data: response.data,
      pin: pin
    });
    
  } catch (error) {
    console.error('Error fetching commercial data:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch commercial data',
      message: error.message
    });
  }
});

// Fetch both assessment and commercial data in one call
app.get('/api/property/:pin', async (req, res) => {
  try {
    const { pin } = req.params;
    
    console.log(`Fetching all property data for PIN: ${pin}`);
    
    // Fetch both assessment and commercial data in parallel
    const [assessmentResponse, commercialResponse] = await Promise.allSettled([
      axios.get(`https://datacatalog.cookcountyil.gov/resource/uzyt-m557.json?pin=${pin}&$order=year DESC&$limit=10`, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'TaxAnalysisApp/1.0'
        }
      }),
      axios.get(`https://datacatalog.cookcountyil.gov/resource/csik-bsws.json?pins=${pin}&$order=year DESC&$limit=10`, {
        headers: {
          'Accept': 'application/json',
          'User-Agent': 'TaxAnalysisApp/1.0'
        }
      })
    ]);
    
    const result = {
      success: true,
      pin: pin,
      assessment: {
        success: assessmentResponse.status === 'fulfilled',
        data: assessmentResponse.status === 'fulfilled' ? assessmentResponse.value.data : [],
        error: assessmentResponse.status === 'rejected' ? assessmentResponse.reason.message : null
      },
      commercial: {
        success: commercialResponse.status === 'fulfilled',
        data: commercialResponse.status === 'fulfilled' ? commercialResponse.value.data : [],
        error: commercialResponse.status === 'rejected' ? commercialResponse.reason.message : null
      }
    };
    
    console.log(`Assessment records: ${result.assessment.data.length}, Commercial records: ${result.commercial.data.length}`);
    
    res.json(result);
    
  } catch (error) {
    console.error('Error fetching property data:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch property data',
      message: error.message
    });
  }
});

// Batch fetch for multiple PINs
app.post('/api/properties/batch', async (req, res) => {
  try {
    const { pins } = req.body;
    
    if (!pins || !Array.isArray(pins) || pins.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid request: pins array is required'
      });
    }
    
    console.log(`Batch fetching data for ${pins.length} PINs`);
    
    // Fetch data for all PINs in parallel
    const results = await Promise.allSettled(
      pins.map(async (pin) => {
        const [assessmentResponse, commercialResponse] = await Promise.allSettled([
          axios.get(`https://datacatalog.cookcountyil.gov/resource/uzyt-m557.json?pin=${pin}&$order=year DESC&$limit=10`, {
            headers: {
              'Accept': 'application/json',
              'User-Agent': 'TaxAnalysisApp/1.0'
            }
          }),
          axios.get(`https://datacatalog.cookcountyil.gov/resource/csik-bsws.json?pins=${pin}&$order=year DESC&$limit=10`, {
            headers: {
              'Accept': 'application/json',
              'User-Agent': 'TaxAnalysisApp/1.0'
            }
          })
        ]);
        
        return {
          pin,
          assessment: {
            success: assessmentResponse.status === 'fulfilled',
            data: assessmentResponse.status === 'fulfilled' ? assessmentResponse.value.data : [],
            error: assessmentResponse.status === 'rejected' ? assessmentResponse.reason.message : null
          },
          commercial: {
            success: commercialResponse.status === 'fulfilled',
            data: commercialResponse.status === 'fulfilled' ? commercialResponse.value.data : [],
            error: commercialResponse.status === 'rejected' ? commercialResponse.reason.message : null
          }
        };
      })
    );
    
    const processedResults = results.map((result, index) => ({
      pin: pins[index],
      success: result.status === 'fulfilled',
      data: result.status === 'fulfilled' ? result.value : null,
      error: result.status === 'rejected' ? result.reason.message : null
    }));
    
    console.log(`Batch fetch completed: ${processedResults.filter(r => r.success).length}/${pins.length} successful`);
    
    res.json({
      success: true,
      results: processedResults
    });
    
  } catch (error) {
    console.error('Error in batch fetch:', error.message);
    res.status(500).json({
      success: false,
      error: 'Failed to batch fetch property data',
      message: error.message
    });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: err.message
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════╗
║   Cook County Tax Analysis API Server                 ║
║   Server running on http://localhost:${PORT}           ║
║                                                        ║
║   Available Endpoints:                                ║
║   GET  /health                                        ║
║   GET  /api/assessment/:pin                           ║
║   GET  /api/commercial/:pin                           ║
║   GET  /api/property/:pin                             ║
║   POST /api/properties/batch                          ║
╚════════════════════════════════════════════════════════╝
  `);
});

module.exports = app;
