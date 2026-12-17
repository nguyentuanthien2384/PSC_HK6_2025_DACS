import React, { useEffect, useRef, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
} from 'chart.js';
import { Line, Pie, Bar } from 'react-chartjs-2';
import { getCountCardStatistic, getCountStatusOrder, getStatisticByMonth, getStatisticByDay, getStatisticByRange } from '../../services/userService'
import moment from 'moment'
import { Link } from 'react-router-dom';
import DatePicker from "react-datepicker";

import "react-datepicker/dist/react-datepicker.css";
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);



let getOptions = (title) => {
  return {
    responsive: true,
    plugins: {
      legend: {
        position: 'top',
      },
      title: {
        display: true,
        text: title,
      },
    },
  }
}





export const MAX_RANGE_DAYS = 366;
const shopToday = () => moment().utcOffset(420);
export const defaultRange = () => ({ fromDate: shopToday().subtract(29, 'days').format('YYYY-MM-DD'), toDate: shopToday().format('YYYY-MM-DD') });
// Same rules as the backend so invalid ranges never reach the API.
export const rangeError = ({ fromDate, toDate }) => {
  if (!fromDate || !toDate) return 'Vui lòng chọn đủ từ ngày và đến ngày.';
  const from = moment.utc(fromDate, 'YYYY-MM-DD', true), to = moment.utc(toDate, 'YYYY-MM-DD', true);
  if (!from.isValid() || !to.isValid()) return 'Ngày thống kê không hợp lệ.';
  if (from.isAfter(to)) return 'Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.';
  if (to.diff(from, 'days') + 1 > MAX_RANGE_DAYS) return `Khoảng thống kê tối đa ${MAX_RANGE_DAYS} ngày.`;
  return '';
};
const rangeOptions = {
  responsive: true,
  interaction: { mode: 'index', intersect: false },
  plugins: { legend: { position: 'top' }, title: { display: true, text: 'Doanh thu và số đơn giao thành công theo từng ngày' } },
  scales: { y: { position: 'left', beginAtZero: true, title: { display: true, text: 'Doanh thu (VNĐ)' } }, y1: { position: 'right', beginAtZero: true, grid: { drawOnChartArea: false }, ticks: { precision: 0 }, title: { display: true, text: 'Số đơn' } } },
};

const Home = () => {
  const [errors, setErrors] = useState({});
  const versions = useRef({});
  const loadReport = async (key, fetchReport, apply) => {
    const version = (versions.current[key] || 0) + 1;
    versions.current[key] = version;
    setErrors(previous => ({ ...previous, [key]: '' }));
    try {
      const result = await fetchReport();
      if (versions.current[key] !== version) return;
      if (!result || result.errCode !== 0) throw new Error(result?.errMessage || 'Không tải được thống kê.');
      apply(result.data);
    } catch (failure) {
      if (versions.current[key] === version) {
        apply({});
        setErrors(previous => ({ ...previous, [key]: failure.message || 'Không tải được thống kê.' }));
      }
    }
  };
  const [CountCard, setCountCard] = useState({})
  const [CountStatusOrder, setCountStatusOrder] = useState({})
  const [StatisticOrderByMonth, setStatisticOrderByMonth] = useState({})
  const [StatisticOrderByDay, setStatisticOrderByDay] = useState({})
  const [dateRange, setDateRange] = useState([null, null]);
  const [startDate, endDate] = dateRange;
  const [DateTime, setDateTime] = useState(new Date());
  const [type, settype] = useState('month')
  const [month, setmonth] = useState(new Date());
  const [year, setyear] = useState(new Date());
  const [range, setRange] = useState(defaultRange);
  const [StatisticByRange, setStatisticByRange] = useState({});
  useEffect(() => {
    loadStatisticByRange(range)
    loadCountCard()
    loadStatusOrder()
    loadStatisticOrderByMonth(moment(year).format("YYYY"))
    loadStatisticOrderByDay(moment(year).format("YYYY"), moment(new Date()).format("M"))

  }, [])

  const dataPie = {
    labels: CountStatusOrder.arrayLable || [],
    datasets: [
      {
        label: 'Số đơn hàng',
        data: CountStatusOrder.arrayValue || [],
        backgroundColor: [
          'rgba(255, 99, 132, 0.2)',
          'rgba(54, 162, 235, 0.2)',
          'rgba(255, 206, 86, 0.2)',
          'rgba(75, 192, 192, 0.2)',
          'rgba(153, 102, 255, 0.2)',

        ],
        borderColor: [
          'rgba(255, 99, 132, 1)',
          'rgba(54, 162, 235, 1)',
          'rgba(255, 206, 86, 1)',
          'rgba(75, 192, 192, 1)',
          'rgba(153, 102, 255, 1)',

        ],
        borderWidth: 1,

      },

    ],


  };
  const dataLine = {
    labels: StatisticOrderByMonth.arrayMonthLable || [],
    datasets: [

      {
        label: 'Doanh thu',
        data: StatisticOrderByMonth.arrayMonthValue || [],
        borderColor: 'rgb(53, 162, 235)',
        backgroundColor: 'rgba(53, 162, 235, 0.5)',
      },
    ],
  };
  const dataBar = {
    labels: StatisticOrderByDay.arrayDayLable || [],
    datasets: [
      {
        label: 'Doanh thu',
        data: StatisticOrderByDay.arrayDayValue || [],
        backgroundColor: 'rgba(255, 99, 132, 0.5)',
      },

    ],
  };
  const dataRange = {
    labels: StatisticByRange.arrayDayLable || [],
    datasets: [
      { type: 'bar', label: 'Doanh thu', data: StatisticByRange.arrayDayValue || [], backgroundColor: 'rgba(53, 162, 235, 0.5)', yAxisID: 'y' },
      { type: 'line', label: 'Số đơn', data: StatisticByRange.arrayOrderCount || [], borderColor: 'rgb(255, 99, 132)', backgroundColor: 'rgba(255, 99, 132, 0.5)', yAxisID: 'y1' },
    ],
  };
  let loadStatisticByRange = async (value) => {
    const invalid = rangeError(value);
    if (invalid) { versions.current.range = (versions.current.range || 0) + 1; setStatisticByRange({}); setErrors(previous => ({ ...previous, range: invalid })); return; }
    await loadReport('range', () => getStatisticByRange(value), setStatisticByRange);
  }
  let loadCountCard = async () => {
    await loadReport('cards', getCountCardStatistic, setCountCard);
  }

  let loadStatusOrder = async () => {
    if (type == 'day' && (!startDate || !endDate)) { setErrors(previous => ({ ...previous, status: 'Vui lòng chọn đủ ngày bắt đầu và ngày kết thúc.' })); return; }

    await loadReport('status', () => getCountStatusOrder({
      oneDate: type == 'day' ? startDate : DateTime,
      twoDate: endDate,
      type: type
    }), setCountStatusOrder);
  }
  let handleOnclick = () => {

    loadStatusOrder()
  }
  let loadStatisticOrderByMonth = async (year) => {
    await loadReport('month', () => getStatisticByMonth(year), setStatisticOrderByMonth);
  }
  let loadStatisticOrderByDay = async (year, month) => {
    await loadReport('day', () => getStatisticByDay({ year, month }), setStatisticOrderByDay);
  }
  let handleOnChangeYear = (year) => {
    if (!year) return;
    setyear(year)
    loadStatisticOrderByMonth(moment(year).format("YYYY"))
  }
  let handleOnChangeDatePickerFromDate = (date) => {
    if (!date) return;
    setmonth(date)
    loadStatisticOrderByDay(moment(date).format("YYYY"), moment(date).format("M"))
  }
  return (
    <div className="container-fluid px-4">
      <h1 className="mt-4">THỐNG KÊ</h1>
      {Object.values(errors).filter(Boolean).map((error, index) => <p role="alert" className="text-danger" key={index}>{error}</p>)}
      <p>Doanh thu ghi nhận khi giao xong. Biểu đồ trạng thái thống kê các đơn đặt trong kỳ.</p>
      <ol className="breadcrumb mb-4">
        <li className="breadcrumb-item active">Trang thống kê</li>
      </ol>
      <div className="row">
        <div className="col-xl-3 col-md-6">
          <div className="card bg-primary text-white mb-4">
            <div className="card-body">TỔNG SỐ ĐƠN HÀNG ({CountCard.countOrder || 0})</div>
            <div className="card-footer d-flex align-items-center justify-content-between">
              <Link className="small text-white stretched-link" to={'/system/home/list-order'}>Chi tiết</Link>
              <div className="small text-white"><i className="fas fa-angle-right" /></div>
            </div>
          </div>
        </div>
        <div className="col-xl-3 col-md-6">
          <div className="card bg-warning text-white mb-4">
            <div className="card-body">ĐÁNH GIÁ ({CountCard.countReview || 0})</div>
            <div className="card-footer d-flex align-items-center justify-content-between">
              <Link className="small text-white stretched-link" to="/system/home/list-product">Xem sản phẩm</Link>
              <div className="small text-white"><i className="fas fa-angle-right" /></div>
            </div>
          </div>
        </div>
        <div className="col-xl-3 col-md-6">
          <div className="card bg-success text-white mb-4">
            <div className="card-body">SẢN PHẨM ({CountCard.countProduct || 0})</div>
            <div className="card-footer d-flex align-items-center justify-content-between">
              <Link className="small text-white stretched-link" to={'/system/home/list-product'}>Chi tiết</Link>
              <div className="small text-white"><i className="fas fa-angle-right" /></div>
            </div>
          </div>
        </div>
        <div className="col-xl-3 col-md-6">
          <div className="card bg-danger text-white mb-4">
            <div className="card-body">THÀNH VIÊN ({CountCard.countUser || 0})</div>
            <div className="card-footer d-flex align-items-center justify-content-between">
              <Link className="small text-white stretched-link" to={'/system/home/list-user'}>Chi tiết</Link>
              <div className="small text-white"><i className="fas fa-angle-right" /></div>
            </div>
          </div>
        </div>
      </div>
      <div className='row'>
        <div className="col-md-8">
          <label>Chọn năm</label>
          <DatePicker
            selected={year}
            onChange={(date) => handleOnChangeYear(date)}
            dateFormat="yyyy"
            showYearPicker
            className='form-control col-md-2'
          />
          <Line options={getOptions('Biểu đồ doanh thu theo từng tháng trong năm')} data={dataLine} />
        </div>
        <div className="col-md-4">
          <form>
            <div className="form-row">
              <div className="form-group col-md-8">
                <label htmlFor="inputZip">Loại thống kê</label>
                <select value={type} name="type" onChange={(event) => settype(event.target.value)} id="inputState" className="form-control">
                  <option value="day">Ngày</option>
                  <option value="month">Tháng</option>
                  <option value="year">Năm</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              {type == "day" &&
                <>

                  <div className="form-group col-md-8">
                    <DatePicker
                      showMonthDropdown
                      showYearDropdown
                      selectsRange={true}
                      startDate={startDate}
                      endDate={endDate}
                      onChange={(update) => {
                        setDateRange(update);
                      }}
                      className="form-control"
                      isClearable={true}
                    />
                  </div>


                </>
              }
              {type == "month" &&
                <>
                  <div className="form-group col-md-8">
                    <label htmlFor="inputCity">Chọn tháng</label>
                    <DatePicker
                      selected={DateTime}
                      onChange={(date) => setDateTime(date)}
                      dateFormat="MM/yyyy"
                      showMonthYearPicker
                      className='form-control'
                    />
                  </div>
                </>
              }
              {type == "year" &&
                <>
                  <div className="form-group col-md-8">
                    <label htmlFor="inputCity">Chọn năm</label>
                    <DatePicker
                      selected={DateTime}
                      onChange={(date) => setDateTime(date)}
                      dateFormat="yyyy"
                      showYearPicker
                      className='form-control'
                    />
                  </div>
                </>
              }


            </div>
            <button type="button" onClick={() => handleOnclick()} className="btn btn-primary">Lọc</button>
          </form>
          <Pie data={dataPie} options={getOptions('Trạng thái các đơn đặt trong kỳ')} />
        </div>
      </div>
      <div className='row'>
        <div className='col-sm-11'>
          <label>Chọn tháng</label>
          <DatePicker
            selected={month}
            onChange={(date) => handleOnChangeDatePickerFromDate(date)}
            dateFormat="MM/yyyy"
            showMonthYearPicker
            className='form-control col-md-2'
          />
          <Bar options={getOptions('Biểu đồ doanh thu theo từng ngày trong tháng')} data={dataBar} />
        </div>

      </div>
      <section className='row mt-4' aria-labelledby="range-chart-title">
        <div className='col-sm-11'>
          <h2 id="range-chart-title" className="h5">Doanh thu theo khoảng ngày (tối đa {MAX_RANGE_DAYS} ngày)</h2>
          <form className="form-row align-items-end" onSubmit={event => { event.preventDefault(); loadStatisticByRange(range); }}>
            <div className="form-group col-md-3">
              <label htmlFor="range-from">Từ ngày</label>
              <input id="range-from" type="date" className="form-control" value={range.fromDate} onChange={event => setRange(previous => ({ ...previous, fromDate: event.target.value }))} />
            </div>
            <div className="form-group col-md-3">
              <label htmlFor="range-to">Đến ngày</label>
              <input id="range-to" type="date" className="form-control" value={range.toDate} onChange={event => setRange(previous => ({ ...previous, toDate: event.target.value }))} />
            </div>
            <div className="form-group col-md-3">
              <button type="submit" className="btn btn-primary">Xem biểu đồ</button>
            </div>
          </form>
          {StatisticByRange.dayCount > 0 && <p role="status">{StatisticByRange.dayCount} ngày · Tổng doanh thu {Number(StatisticByRange.totalRevenue || 0).toLocaleString('vi-VN')} ₫ · {StatisticByRange.totalOrders || 0} đơn giao thành công</p>}
          <Bar options={rangeOptions} data={dataRange} />
        </div>
      </section>
    </div>
  )
}
export default Home;
