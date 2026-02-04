import React, { useState } from 'react';
import { Building2, Calculator, FileText, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function CookCountyTaxAnalysis() {
  const [pins, setPins] = useState('');
  const [analyzeCurrentTaxes, setAnalyzeCurrentTaxes] = useState(false);
  const [performIncomeApproach, setPerformIncomeApproach] = useState(false);
  
  // Income approach fields
  const [potentialGrossIncome, setPotentialGrossIncome] = useState('');
  const [vacancyFactor, setVacancyFactor] = useState('');
  const [expenseRatio, setExpenseRatio] = useState('');
  const [capRate, setCapRate] = useState('');
  const [levelOfAssessment, setLevelOfAssessment] = useState('25');
  const [purchasePrice, setPurchasePrice] = useState('');
  
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);

  // Cook County equalization factor (2024)
  const EQUALIZATION_FACTOR = 3.0355;

  // Backend API URL - change this if your backend runs on a different port
  const API_BASE_URL = 'http://localhost:3001';

  const fetchAssessmentData = async (pin) => {
    const url = `${API_BASE_URL}/api/assessment/${pin}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch assessment data');
    const result = await response.json();
    if (!result.success) throw new Error(result.error || 'Failed to fetch assessment data');
    return result.data;
  };

  const fetchCommercialData = async (pin) => {
    const url = `${API_BASE_URL}/api/commercial/${pin}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch commercial data');
    const result = await response.json();
    if (!result.success) throw new Error(result.error || 'Failed to fetch commercial data');
    return result.data;
  };

  const getMostRecentAssessment = (data) => {
    if (data.board_tot) return { value: parseFloat(data.board_tot), type: 'Board of Review certified assessment' };
    if (data.certified_tot) return { value: parseFloat(data.certified_tot), type: 'Assessor certified assessment' };
    if (data.mailed_tot) return { value: parseFloat(data.mailed_tot), type: 'Assessor original assessment' };
    return { value: 0, type: 'Unknown' };
  };

  const calculateTaxes = (assessment, taxRate) => {
    return assessment * (taxRate / 100) * EQUALIZATION_FACTOR;
  };

  const calculateIncomeApproachAssessment = (pgi, vacancy, expense, cap, taxRate, loa) => {
    const vacancyDecimal = parseFloat(vacancy) / 100;
    const expenseDecimal = parseFloat(expense) / 100;
    const capRateDecimal = parseFloat(cap) / 100;
    const loaDecimal = parseFloat(loa) / 100;
    
    // Calculate effective gross income
    const egi = parseFloat(pgi) * (1 - vacancyDecimal);
    
    // Calculate net operating income
    const noi = egi * (1 - expenseDecimal);
    
    // Calculate tax load
    const taxLoad = (taxRate / 100) * EQUALIZATION_FACTOR * loaDecimal;
    
    // Calculate loaded cap rate
    const loadedCapRate = capRateDecimal + taxLoad;
    
    // Calculate market value
    const marketValue = noi / loadedCapRate;
    
    // Calculate assessment
    const assessment = marketValue * loaDecimal;
    
    return {
      egi,
      noi,
      loadedCapRate: loadedCapRate * 100,
      marketValue,
      assessment,
      taxes: calculateTaxes(assessment, taxRate)
    };
  };

  const handleAnalyze = async () => {
    setLoading(true);
    setError(null);
    setResults(null);

    try {
      const pinList = pins.split(',').map(p => p.trim()).filter(p => p);
      
      if (pinList.length === 0) {
        throw new Error('Please enter at least one PIN');
      }

      const allResults = {
        currentTaxAnalysis: null,
        incomeApproachAnalysis: null,
        purchasePriceAnalysis: null
      };

      // Analyze Current Taxes
      if (analyzeCurrentTaxes) {
        const assessmentData = await fetchAssessmentData(pinList[0]);
        
        if (assessmentData.length === 0) {
          throw new Error('No assessment data found for this PIN');
        }

        const data = assessmentData[0];
        const assessment = getMostRecentAssessment(data);
        
        // Note: Tax rate lookup would need the tax rate PDF data
        // Using a placeholder of 7.5% for demonstration
        const taxRate = 7.5;
        const taxes = calculateTaxes(assessment.value, taxRate);

        let commercialData = null;
        try {
          const commData = await fetchCommercialData(pinList[0]);
          if (commData.length > 0) {
            commercialData = commData[0];
          }
        } catch (e) {
          console.log('No commercial data available');
        }

        allResults.currentTaxAnalysis = {
          pin: pinList[0],
          township: data.township_name,
          year: data.year,
          assessment: assessment.value,
          assessmentType: assessment.type,
          taxRate,
          taxes,
          commercialData
        };
      }

      // Perform Income Approach Analysis
      if (performIncomeApproach) {
        if (!potentialGrossIncome || !vacancyFactor || !expenseRatio || !capRate || !levelOfAssessment) {
          throw new Error('All income approach fields are required except Purchase Price');
        }

        // Using placeholder tax rate - in production this would come from the tax rate PDF
        const taxRate = 7.5;
        
        const incomeAnalysis = calculateIncomeApproachAssessment(
          potentialGrossIncome,
          vacancyFactor,
          expenseRatio,
          capRate,
          taxRate,
          levelOfAssessment
        );

        allResults.incomeApproachAnalysis = {
          ...incomeAnalysis,
          pgi: parseFloat(potentialGrossIncome),
          vacancy: parseFloat(vacancyFactor),
          expense: parseFloat(expenseRatio),
          capRate: parseFloat(capRate),
          taxRate,
          loa: parseFloat(levelOfAssessment)
        };

        // Purchase Price Analysis (optional)
        if (purchasePrice && parseFloat(purchasePrice) > 0) {
          const ppAssessment = parseFloat(purchasePrice) * (parseFloat(levelOfAssessment) / 100);
          const ppTaxes = calculateTaxes(ppAssessment, taxRate);
          const currentAssessment = allResults.currentTaxAnalysis?.assessment || 0;

          allResults.purchasePriceAnalysis = {
            purchasePrice: parseFloat(purchasePrice),
            assessment: ppAssessment,
            taxes: ppTaxes,
            exceedsCurrentAssessment: ppAssessment > currentAssessment
          };
        }
      }

      setResults(allResults);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  const formatNumber = (value) => {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(value);
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #1e3a5f 0%, #2d5a7b 50%, #1e3a5f 100%)',
      fontFamily: '"Playfair Display", Georgia, serif',
      padding: '2rem'
    }}>
      <div style={{
        maxWidth: '1200px',
        margin: '0 auto'
      }}>
        {/* Header */}
        <div style={{
          textAlign: 'center',
          marginBottom: '3rem',
          animation: 'fadeIn 0.6s ease-out'
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '1rem',
            marginBottom: '1rem'
          }}>
            <Building2 size={48} color="#d4af37" />
            <h1 style={{
              fontSize: '3rem',
              fontWeight: '700',
              color: '#d4af37',
              margin: 0,
              letterSpacing: '0.5px'
            }}>
              Cook County Tax Analysis
            </h1>
          </div>
          <p style={{
            fontSize: '1.125rem',
            color: '#b8c5d6',
            fontFamily: '"Lato", sans-serif',
            letterSpacing: '0.5px'
          }}>
            Professional Property Assessment & Income Approach Calculator
          </p>
        </div>

        {/* Main Form Card */}
        <div style={{
          background: 'rgba(255, 255, 255, 0.98)',
          borderRadius: '16px',
          padding: '2.5rem',
          boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
          animation: 'slideUp 0.6s ease-out 0.2s both'
        }}>
          {/* PIN Input */}
          <div style={{ marginBottom: '2rem' }}>
            <label style={{
              display: 'block',
              fontSize: '1rem',
              fontWeight: '600',
              color: '#1e3a5f',
              marginBottom: '0.75rem',
              fontFamily: '"Lato", sans-serif'
            }}>
              Property Identification Number(s) (PIN)
            </label>
            <div style={{ display: 'flex', gap: '1rem' }}>
              <input
                type="text"
                value={pins}
                onChange={(e) => setPins(e.target.value)}
                placeholder="Enter PIN(s) separated by commas"
                style={{
                  flex: 1,
                  padding: '0.875rem 1.25rem',
                  fontSize: '1rem',
                  border: '2px solid #d1d5db',
                  borderRadius: '8px',
                  fontFamily: '"Lato", sans-serif',
                  transition: 'all 0.2s',
                  outline: 'none'
                }}
                onFocus={(e) => e.target.style.borderColor = '#2d5a7b'}
                onBlur={(e) => e.target.style.borderColor = '#d1d5db'}
              />
            </div>
          </div>

          {/* Analysis Options */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: '1.5rem',
            marginBottom: '2rem'
          }}>
            <label style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              cursor: 'pointer',
              padding: '1rem',
              background: analyzeCurrentTaxes ? '#f0f9ff' : '#f9fafb',
              border: `2px solid ${analyzeCurrentTaxes ? '#2d5a7b' : '#e5e7eb'}`,
              borderRadius: '8px',
              transition: 'all 0.2s',
              fontFamily: '"Lato", sans-serif'
            }}>
              <input
                type="checkbox"
                checked={analyzeCurrentTaxes}
                onChange={(e) => setAnalyzeCurrentTaxes(e.target.checked)}
                style={{ width: '20px', height: '20px', cursor: 'pointer' }}
              />
              <div>
                <div style={{ fontWeight: '600', color: '#1e3a5f', fontSize: '1rem' }}>
                  Analyze Current Taxes
                </div>
                <div style={{ fontSize: '0.875rem', color: '#6b7280' }}>
                  Scrape current assessment data
                </div>
              </div>
            </label>

            <label style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              cursor: 'pointer',
              padding: '1rem',
              background: performIncomeApproach ? '#f0f9ff' : '#f9fafb',
              border: `2px solid ${performIncomeApproach ? '#2d5a7b' : '#e5e7eb'}`,
              borderRadius: '8px',
              transition: 'all 0.2s',
              fontFamily: '"Lato", sans-serif'
            }}>
              <input
                type="checkbox"
                checked={performIncomeApproach}
                onChange={(e) => setPerformIncomeApproach(e.target.checked)}
                style={{ width: '20px', height: '20px', cursor: 'pointer' }}
              />
              <div>
                <div style={{ fontWeight: '600', color: '#1e3a5f', fontSize: '1rem' }}>
                  Perform Income Approach Analysis
                </div>
                <div style={{ fontSize: '0.875rem', color: '#6b7280' }}>
                  Calculate based on income data
                </div>
              </div>
            </label>
          </div>

          {/* Income Approach Fields */}
          {performIncomeApproach && (
            <div style={{
              background: '#f8fafc',
              padding: '2rem',
              borderRadius: '12px',
              marginBottom: '2rem',
              border: '1px solid #e2e8f0',
              animation: 'fadeIn 0.3s ease-out'
            }}>
              <h3 style={{
                fontSize: '1.25rem',
                fontWeight: '600',
                color: '#1e3a5f',
                marginBottom: '1.5rem',
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontFamily: '"Lato", sans-serif'
              }}>
                <Calculator size={24} />
                Income Approach Parameters
              </h3>

              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '1.5rem'
              }}>
                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '0.875rem',
                    fontWeight: '600',
                    color: '#374151',
                    marginBottom: '0.5rem',
                    fontFamily: '"Lato", sans-serif'
                  }}>
                    Potential Gross Income *
                  </label>
                  <input
                    type="number"
                    value={potentialGrossIncome}
                    onChange={(e) => setPotentialGrossIncome(e.target.value)}
                    placeholder="e.g., 500000"
                    style={{
                      width: '100%',
                      padding: '0.75rem 1rem',
                      fontSize: '1rem',
                      border: '2px solid #d1d5db',
                      borderRadius: '6px',
                      fontFamily: '"Lato", sans-serif',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '0.875rem',
                    fontWeight: '600',
                    color: '#374151',
                    marginBottom: '0.5rem',
                    fontFamily: '"Lato", sans-serif'
                  }}>
                    Vacancy Factor (%) *
                  </label>
                  <input
                    type="number"
                    value={vacancyFactor}
                    onChange={(e) => setVacancyFactor(e.target.value)}
                    placeholder="e.g., 5"
                    style={{
                      width: '100%',
                      padding: '0.75rem 1rem',
                      fontSize: '1rem',
                      border: '2px solid #d1d5db',
                      borderRadius: '6px',
                      fontFamily: '"Lato", sans-serif',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '0.875rem',
                    fontWeight: '600',
                    color: '#374151',
                    marginBottom: '0.5rem',
                    fontFamily: '"Lato", sans-serif'
                  }}>
                    Expense Ratio (%) *
                  </label>
                  <input
                    type="number"
                    value={expenseRatio}
                    onChange={(e) => setExpenseRatio(e.target.value)}
                    placeholder="e.g., 35"
                    style={{
                      width: '100%',
                      padding: '0.75rem 1rem',
                      fontSize: '1rem',
                      border: '2px solid #d1d5db',
                      borderRadius: '6px',
                      fontFamily: '"Lato", sans-serif',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '0.875rem',
                    fontWeight: '600',
                    color: '#374151',
                    marginBottom: '0.5rem',
                    fontFamily: '"Lato", sans-serif'
                  }}>
                    Cap Rate (%) *
                  </label>
                  <input
                    type="number"
                    value={capRate}
                    onChange={(e) => setCapRate(e.target.value)}
                    placeholder="e.g., 7.5"
                    step="0.01"
                    style={{
                      width: '100%',
                      padding: '0.75rem 1rem',
                      fontSize: '1rem',
                      border: '2px solid #d1d5db',
                      borderRadius: '6px',
                      fontFamily: '"Lato", sans-serif',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '0.875rem',
                    fontWeight: '600',
                    color: '#374151',
                    marginBottom: '0.5rem',
                    fontFamily: '"Lato", sans-serif'
                  }}>
                    Level of Assessment (%) *
                  </label>
                  <input
                    type="number"
                    value={levelOfAssessment}
                    onChange={(e) => setLevelOfAssessment(e.target.value)}
                    placeholder="e.g., 25"
                    style={{
                      width: '100%',
                      padding: '0.75rem 1rem',
                      fontSize: '1rem',
                      border: '2px solid #d1d5db',
                      borderRadius: '6px',
                      fontFamily: '"Lato", sans-serif',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>

                <div>
                  <label style={{
                    display: 'block',
                    fontSize: '0.875rem',
                    fontWeight: '600',
                    color: '#374151',
                    marginBottom: '0.5rem',
                    fontFamily: '"Lato", sans-serif'
                  }}>
                    Purchase Price (Optional)
                  </label>
                  <input
                    type="number"
                    value={purchasePrice}
                    onChange={(e) => setPurchasePrice(e.target.value)}
                    placeholder="e.g., 2000000"
                    style={{
                      width: '100%',
                      padding: '0.75rem 1rem',
                      fontSize: '1rem',
                      border: '2px solid #d1d5db',
                      borderRadius: '6px',
                      fontFamily: '"Lato", sans-serif',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Analyze Button */}
          <button
            onClick={handleAnalyze}
            disabled={loading || (!analyzeCurrentTaxes && !performIncomeApproach)}
            style={{
              width: '100%',
              padding: '1.125rem 2rem',
              fontSize: '1.125rem',
              fontWeight: '600',
              color: 'white',
              background: loading ? '#9ca3af' : 'linear-gradient(135deg, #2d5a7b 0%, #1e3a5f 100%)',
              border: 'none',
              borderRadius: '8px',
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'all 0.3s',
              fontFamily: '"Lato", sans-serif',
              boxShadow: '0 4px 12px rgba(45, 90, 123, 0.3)',
              opacity: (!analyzeCurrentTaxes && !performIncomeApproach) ? 0.5 : 1
            }}
            onMouseEnter={(e) => {
              if (!loading && (analyzeCurrentTaxes || performIncomeApproach)) {
                e.target.style.transform = 'translateY(-2px)';
                e.target.style.boxShadow = '0 6px 20px rgba(45, 90, 123, 0.4)';
              }
            }}
            onMouseLeave={(e) => {
              e.target.style.transform = 'translateY(0)';
              e.target.style.boxShadow = '0 4px 12px rgba(45, 90, 123, 0.3)';
            }}
          >
            {loading ? 'Analyzing...' : 'Generate Analysis Report'}
          </button>
        </div>

        {/* Error Message */}
        {error && (
          <div style={{
            marginTop: '2rem',
            background: 'rgba(239, 68, 68, 0.1)',
            border: '2px solid #ef4444',
            borderRadius: '12px',
            padding: '1.5rem',
            animation: 'fadeIn 0.3s ease-out'
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              color: '#dc2626'
            }}>
              <AlertCircle size={24} />
              <div>
                <div style={{ fontWeight: '600', fontSize: '1rem', fontFamily: '"Lato", sans-serif' }}>
                  Analysis Error
                </div>
                <div style={{ fontSize: '0.875rem', marginTop: '0.25rem', fontFamily: '"Lato", sans-serif' }}>
                  {error}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Results Report */}
        {results && (
          <div style={{
            marginTop: '2rem',
            background: 'rgba(255, 255, 255, 0.98)',
            borderRadius: '16px',
            padding: '2.5rem',
            boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)',
            animation: 'fadeIn 0.5s ease-out'
          }}>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
              marginBottom: '2rem',
              paddingBottom: '1.5rem',
              borderBottom: '2px solid #e5e7eb'
            }}>
              <FileText size={32} color="#2d5a7b" />
              <h2 style={{
                fontSize: '2rem',
                fontWeight: '700',
                color: '#1e3a5f',
                margin: 0,
                fontFamily: '"Playfair Display", serif'
              }}>
                Tax Analysis Report
              </h2>
            </div>

            {/* Current Tax Analysis */}
            {results.currentTaxAnalysis && (
              <div style={{
                marginBottom: '2.5rem',
                padding: '2rem',
                background: '#f8fafc',
                borderRadius: '12px',
                border: '1px solid #e2e8f0'
              }}>
                <h3 style={{
                  fontSize: '1.5rem',
                  fontWeight: '600',
                  color: '#1e3a5f',
                  marginBottom: '1.5rem',
                  fontFamily: '"Lato", sans-serif'
                }}>
                  Current Tax Assessment
                </h3>
                <div style={{
                  fontSize: '1.0625rem',
                  lineHeight: '1.8',
                  color: '#1f2937',
                  fontFamily: '"Lato", sans-serif'
                }}>
                  <p>
                    The property (PIN: <strong>{results.currentTaxAnalysis.pin}</strong>) is located in{' '}
                    <strong>{results.currentTaxAnalysis.township}</strong> township and is currently assessed at{' '}
                    <strong>{formatCurrency(results.currentTaxAnalysis.assessment)}</strong> ({results.currentTaxAnalysis.assessmentType}), 
                    which equates to estimated taxes of{' '}
                    <strong>{formatCurrency(results.currentTaxAnalysis.taxes)}</strong>.
                  </p>

                  {results.currentTaxAnalysis.commercialData && (
                    <p style={{ marginTop: '1.5rem' }}>
                      The property was last reassessed in tax year{' '}
                      <strong>{results.currentTaxAnalysis.commercialData.year || results.currentTaxAnalysis.year}</strong>. 
                      {results.currentTaxAnalysis.commercialData.noi && results.currentTaxAnalysis.commercialData.caprate && (
                        <>
                          {' '}In the reassessment, the Assessor determined that the property has a market value of{' '}
                          <strong>
                            {formatCurrency(
                              parseFloat(results.currentTaxAnalysis.commercialData.noi) / 
                              parseFloat(results.currentTaxAnalysis.commercialData.caprate)
                            )}
                          </strong>{' '}
                          based on the following valuation assumptions: potential gross income of{' '}
                          <strong>{formatCurrency(parseFloat(results.currentTaxAnalysis.commercialData.pgi || 0))}</strong>, 
                          vacancy and collection loss of{' '}
                          <strong>{(parseFloat(results.currentTaxAnalysis.commercialData.vacancy || 0) * 100).toFixed(0)}%</strong>, 
                          effective gross income of{' '}
                          <strong>{formatCurrency(parseFloat(results.currentTaxAnalysis.commercialData.egi || 0))}</strong>, 
                          expense ratio of{' '}
                          <strong>{(parseFloat(results.currentTaxAnalysis.commercialData.exp || 0) * 100).toFixed(0)}%</strong>, 
                          net operating income of{' '}
                          <strong>{formatCurrency(parseFloat(results.currentTaxAnalysis.commercialData.noi || 0))}</strong>, 
                          capitalization rate of{' '}
                          <strong>{(parseFloat(results.currentTaxAnalysis.commercialData.caprate || 0) * 100).toFixed(2)}%</strong>.
                        </>
                      )}
                      {' '}The property will be next reassessed in tax year{' '}
                      <strong>{parseInt(results.currentTaxAnalysis.year) + 3}</strong>.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Income Approach Analysis */}
            {results.incomeApproachAnalysis && (
              <div style={{
                marginBottom: '2.5rem',
                padding: '2rem',
                background: '#f0f9ff',
                borderRadius: '12px',
                border: '1px solid #bae6fd'
              }}>
                <h3 style={{
                  fontSize: '1.5rem',
                  fontWeight: '600',
                  color: '#1e3a5f',
                  marginBottom: '1.5rem',
                  fontFamily: '"Lato", sans-serif'
                }}>
                  Income Approach Analysis
                </h3>
                <div style={{
                  fontSize: '1.0625rem',
                  lineHeight: '1.8',
                  color: '#1f2937',
                  fontFamily: '"Lato", sans-serif'
                }}>
                  <p>
                    The Assessor's Office typically favors the income approach, which values a property based on its 
                    capacity to earn income. Based on the data provided, the income approach analysis supports an 
                    assessment of <strong>{formatCurrency(results.incomeApproachAnalysis.assessment)}</strong>, which 
                    equates to estimated taxes of <strong>{formatCurrency(results.incomeApproachAnalysis.taxes)}</strong>. 
                    This analysis is supported by a potential gross income of{' '}
                    <strong>{formatCurrency(results.incomeApproachAnalysis.pgi)}</strong>, a{' '}
                    <strong>{results.incomeApproachAnalysis.vacancy.toFixed(1)}%</strong> vacancy factor, a{' '}
                    <strong>{results.incomeApproachAnalysis.expense.toFixed(1)}%</strong> expense ratio, and a{' '}
                    <strong>{results.incomeApproachAnalysis.loadedCapRate.toFixed(2)}%</strong> loaded cap rate 
                    (<strong>{results.incomeApproachAnalysis.capRate.toFixed(2)}%</strong> cap rate plus the current tax load).
                  </p>
                </div>
              </div>
            )}

            {/* Purchase Price Analysis */}
            {results.purchasePriceAnalysis && (
              <div style={{
                padding: '2rem',
                background: results.purchasePriceAnalysis.exceedsCurrentAssessment ? '#fef3c7' : '#dcfce7',
                borderRadius: '12px',
                border: results.purchasePriceAnalysis.exceedsCurrentAssessment ? '1px solid #fbbf24' : '1px solid #86efac'
              }}>
                <h3 style={{
                  fontSize: '1.5rem',
                  fontWeight: '600',
                  color: '#1e3a5f',
                  marginBottom: '1.5rem',
                  fontFamily: '"Lato", sans-serif'
                }}>
                  Purchase Price Analysis
                </h3>
                <div style={{
                  fontSize: '1.0625rem',
                  lineHeight: '1.8',
                  color: '#1f2937',
                  fontFamily: '"Lato", sans-serif'
                }}>
                  {results.purchasePriceAnalysis.exceedsCurrentAssessment ? (
                    <p>
                      The Assessor's Office does not typically chase purchase prices, but a purchase price of{' '}
                      <strong>{formatCurrency(results.purchasePriceAnalysis.purchasePrice)}</strong> reflects an 
                      assessment of <strong>{formatCurrency(results.purchasePriceAnalysis.assessment)}</strong> and 
                      estimated taxes of <strong>{formatCurrency(results.purchasePriceAnalysis.taxes)}</strong>. 
                      However, appeal bodies can use recent purchase prices that exceed current market value as a 
                      defense against an appeal.
                    </p>
                  ) : (
                    <p>
                      We can also file an appeal based on the value at the time of purchase. A purchase price of{' '}
                      <strong>{formatCurrency(results.purchasePriceAnalysis.purchasePrice)}</strong> reflects an 
                      assessment of <strong>{formatCurrency(results.purchasePriceAnalysis.assessment)}</strong> and 
                      estimated taxes of <strong>{formatCurrency(results.purchasePriceAnalysis.taxes)}</strong>.
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Success Footer */}
            <div style={{
              marginTop: '2rem',
              padding: '1.25rem',
              background: '#f0fdf4',
              borderRadius: '8px',
              border: '1px solid #86efac',
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem'
            }}>
              <CheckCircle2 size={24} color="#16a34a" />
              <span style={{
                fontSize: '0.9375rem',
                color: '#15803d',
                fontWeight: '500',
                fontFamily: '"Lato", sans-serif'
              }}>
                Analysis completed successfully. Review the report above for detailed findings.
              </span>
            </div>
          </div>
        )}

        {/* Footer Note */}
        <div style={{
          marginTop: '3rem',
          textAlign: 'center',
          fontSize: '0.875rem',
          color: '#b8c5d6',
          fontFamily: '"Lato", sans-serif'
        }}>
          <p style={{ margin: 0 }}>
            Note: Tax rate data requires the Tax Rate PDF. Current calculations use placeholder tax rates.
          </p>
          <p style={{ margin: '0.5rem 0 0 0' }}>
            Equalization Factor: {EQUALIZATION_FACTOR} (2024) | Cook County, Illinois
          </p>
        </div>
      </div>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=Lato:wght@400;600;700&display=swap');

        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }

        @keyframes slideUp {
          from {
            opacity: 0;
            transform: translateY(30px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        input:focus {
          border-color: #2d5a7b !important;
          box-shadow: 0 0 0 3px rgba(45, 90, 123, 0.1);
        }

        button:active:not(:disabled) {
          transform: scale(0.98) !important;
        }
      `}</style>
    </div>
  );
}
